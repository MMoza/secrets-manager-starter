<?php

namespace App\Service;

use App\Entity\Secret;
use App\Entity\User;
use App\Entity\Vault;
use App\Enum\SecretType;
use Doctrine\Persistence\ManagerRegistry;
use Symfony\Component\Uid\Uuid;

/**
 * Crea el vault demo de app:create-dev-user (ADR-013, punto 5): un
 * vault con 3 secretos —password, api_key y nota— cuyos nombres,
 * títulos y payloads van cifrados con la misma fórmula y AAD que
 * usaría el navegador (ADR-012), para poder probar lista, búsqueda y
 * favoritos al instante desde la SPA.
 *
 * Solo para desarrollo: el cliente real cifra en el navegador.
 */
final class DevDemoVaultFactory
{
    public function __construct(private readonly ManagerRegistry $doctrine)
    {
    }

    /** @return Vault el vault demo, ya persistido con sus secretos */
    public function create(User $user, string $vaultKey): Vault
    {
        $vaultId = Uuid::v4()->toRfc4122();
        $vault = new Vault($vaultId);
        $vault->setUser($user);
        $vault->setEncryptedName(DevUserMaterialFactory::seal(
            'Trabajo',
            $vaultKey,
            DevUserMaterialFactory::contentAad($vaultId, 'vault_name', $vaultId),
        )->toArray());

        $secrets = [
            $this->secret($vault, $vaultKey, SecretType::Password, favorite: true, title: 'GitHub personal', payload: [
                'username' => 'ana@example.com',
                'password' => 'cambiar-antes-de-produccion',
                'notes' => '2FA por app; rotar al salir del equipo',
            ]),
            $this->secret($vault, $vaultKey, SecretType::ApiKey, favorite: false, title: 'Stripe producción', payload: [
                'identifier' => 'acct_demo_1',
                'secret' => 'sk_live_51H0demo',
                'notes' => 'Clave de prueba: no sirve para cobrar',
            ]),
            $this->secret($vault, $vaultKey, SecretType::SecureNote, favorite: false, title: 'Código del portal', payload: [
                'notes' => 'Puerta principal: 4821# — timbre 3B',
            ]),
        ];

        $entityManager = $this->doctrine->getManager();
        $entityManager->persist($vault);
        foreach ($secrets as $secret) {
            $entityManager->persist($secret);
        }
        $entityManager->flush();

        return $vault;
    }

    /**
     * @param array<string, string> $payload una de las 3 formas de ADR-013
     */
    private function secret(Vault $vault, string $vaultKey, SecretType $type, bool $favorite, string $title, array $payload): Secret
    {
        $id = Uuid::v4()->toRfc4122();
        $vaultId = $vault->getId();

        $secret = new Secret($id, $vault, $type);
        $secret->setFavorite($favorite);
        $secret->setEncryptedTitle(DevUserMaterialFactory::seal(
            $title,
            $vaultKey,
            DevUserMaterialFactory::contentAad($id, 'title', $vaultId),
        )->toArray());
        $secret->setEncryptedPayload(DevUserMaterialFactory::seal(
            json_encode($payload, JSON_THROW_ON_ERROR | JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE),
            $vaultKey,
            DevUserMaterialFactory::contentAad($id, 'payload', $vaultId),
        )->toArray());

        return $secret;
    }
}
