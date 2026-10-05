<?php

namespace App\Tests\Entity;

use App\Entity\Folder;
use App\Entity\Secret;
use App\Entity\User;
use App\Entity\Vault;
use App\Enum\SecretType;
use Doctrine\ORM\EntityManagerInterface;
use Symfony\Bundle\FrameworkBundle\Test\KernelTestCase;
use Symfony\Component\Uid\Uuid;

/**
 * Prueba de persistencia del agregado User > Vault > Folder/Secret
 * (MODEL.md §1). Verifica round-trip desde BD, el SET NULL al borrar
 * una carpeta (decisión D3) y la cascada al borrar la cuenta.
 */
final class PersistenceTest extends KernelTestCase
{
    private const ENVELOPE_TITLE = ['v' => 1, 'alg' => 'A256GCM', 'iv' => 'dGl0bGUtaXY', 'ct' => 'dGl0bGUtY3Q'];

    private EntityManagerInterface $em;

    protected function setUp(): void
    {
        self::bootKernel();
        $this->em = self::getContainer()->get(EntityManagerInterface::class);
    }

    public function testFullGraphRoundTripAndTimestamps(): void
    {
        [$user, $vault, $folder, $secret] = $this->createGraph();
        $this->em->flush();

        self::assertNotNull($user->getId(), 'flush() debe asignar el id autogenerado');
        $secretId = $secret->getId();

        $this->em->clear();

        $reloaded = $this->em->find(User::class, $user->getId());
        self::assertInstanceOf(User::class, $reloaded);
        self::assertCount(1, $reloaded->getVaults());

        $reloadedVault = $reloaded->getVaults()->first();
        self::assertInstanceOf(Vault::class, $reloadedVault);
        // assertEquals, no assertSame: MySQL JSON reordena las claves de los
        // objetos en su formato binario (valores intactos, orden no garantizado)
        self::assertEquals($vault->getEncryptedName(), $reloadedVault->getEncryptedName());

        self::assertCount(1, $reloadedVault->getSecrets());
        $reloadedSecret = $reloadedVault->getSecrets()->first();
        self::assertInstanceOf(Secret::class, $reloadedSecret);
        self::assertSame($secretId, $reloadedSecret->getId());
        self::assertSame(SecretType::Password, $reloadedSecret->getType());
        self::assertEquals(self::ENVELOPE_TITLE, $reloadedSecret->getEncryptedTitle());
        self::assertNotNull($reloadedSecret->getFolder());
        self::assertNotNull($reloadedVault->getCreatedAt());

        // DATETIME(6) (D5): una actualización no debe pisar createdAt
        $createdAt = $reloadedSecret->getCreatedAt();
        $reloadedSecret->setFavorite(true);
        $this->em->flush();
        $this->em->clear();

        $updated = $this->em->find(Secret::class, $secretId);
        self::assertTrue($updated->isFavorite());
        self::assertGreaterThan($createdAt, $updated->getUpdatedAt(), 'updatedAt debe avanzar y createdAt mantenerse');

        $this->em->remove($updated->getVault()->getUser());
        $this->em->flush();
    }

    public function testDeletingFolderNullsSecretFolderAndDeletingUserCascades(): void
    {
        [$user, $vault, $folder, $secret] = $this->createGraph();
        $this->em->flush();
        $userId = $user->getId();
        $vaultId = $vault->getId();
        $secretId = $secret->getId();

        // D3: borrar la carpeta no borra el secreto, solo lo desvincula
        $this->em->remove($folder);
        $this->em->flush();
        $this->em->clear();

        $orphaned = $this->em->find(Secret::class, $secretId);
        self::assertInstanceOf(Secret::class, $orphaned, 'el secreto sobrevive a su carpeta');
        self::assertNull($orphaned->getFolder(), 'folder_id debe pasar a NULL (onDelete SET NULL)');

        // D3: el borrado de contenido es explícito — solo la cascada de cuenta lo elimina todo
        $this->em->remove($this->em->find(User::class, $userId));
        $this->em->flush();
        $this->em->clear();

        self::assertNull($this->em->find(Secret::class, $secretId));
        self::assertNull($this->em->find(Vault::class, $vaultId));
        self::assertNull($this->em->find(User::class, $userId));
    }

    public function testTransactionRollbackDiscardsFlushedChanges(): void
    {
        $user = $this->createUser();
        $email = $user->getEmail();

        // Transacción explícita: flush() solo anida su commit dentro de la
        // nuestra (DBAL niveles de anidamiento), así que el INSERT real
        // sigue sin confirmarse cuando hacemos rollback
        $conn = $this->em->getConnection();
        $conn->beginTransaction();

        try {
            $this->em->persist($user);
            $this->em->flush();
            throw new \RuntimeException('fallo simulado tras flush');
        } catch (\RuntimeException) {
            $conn->rollBack();
        }

        $this->em->clear();

        self::assertNull(
            $this->em->getRepository(User::class)->findOneBy(['email' => $email]),
            'el rollback deshace el INSERT aunque flush() hubiera terminado bien',
        );
    }

    /**
     * Crea el grafo completo y lo deja persistido (sin flush).
     * Sin cascade persist en las asociaciones: cada entidad se persiste
     * explícitamente, igual que en el código de aplicación.
     *
     * @return array{User, Vault, Folder, Secret}
     */
    private function createGraph(): array
    {
        $user = $this->createUser();

        $vault = new Vault(Uuid::v4()->toRfc4122());
        $vault->setEncryptedName(['v' => 1, 'alg' => 'A256GCM', 'iv' => 'dmF1bHQtaXY', 'ct' => 'dmF1bHQtY3Q']);
        $vault->setUser($user);
        $user->addVault($vault);

        $folder = new Folder(Uuid::v4()->toRfc4122());
        $folder->setVault($vault);
        $folder->setEncryptedName(['v' => 1, 'alg' => 'A256GCM', 'iv' => 'Y2FycC1pdg', 'ct' => 'Y2FycC1jdA']);

        $secret = new Secret(Uuid::v4()->toRfc4122(), $vault, SecretType::Password);
        $secret->setFolder($folder)
            ->setEncryptedTitle(self::ENVELOPE_TITLE)
            ->setEncryptedPayload(['v' => 1, 'alg' => 'A256GCM', 'iv' => 'cGF5bG9hZA', 'ct' => 'cGF5bG9hZA']);

        $this->em->persist($user);
        $this->em->persist($vault);
        $this->em->persist($folder);
        $this->em->persist($secret);

        return [$user, $vault, $folder, $secret];
    }

    private function createUser(): User
    {
        return (new User())
            ->setEmail(sprintf('user-%s@example.com', uniqid('', true)))
            ->setVerifierHash('$argon2id$v=19$m=65536,t=3,p=1$c2FsdA$hh')
            ->setAuthKdfSalt(str_repeat('a1', 32))
            ->setAuthKdfMemory(65536)->setAuthKdfTime(3)->setAuthKdfThreads(1)
            ->setEncKdfSalt(str_repeat('b2', 32))
            ->setEncKdfMemory(65536)->setEncKdfTime(3)->setEncKdfThreads(1)
            ->setWrappedVaultKey(['v' => 1, 'alg' => 'A256GCM', 'iv' => 'dmF1bHQtaXY', 'ct' => 'dmF1bHQtY3Q']);
    }
}
