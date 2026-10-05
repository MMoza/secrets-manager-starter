<?php

namespace App\Tests\Security;

use App\Entity\Folder;
use App\Entity\Secret;
use App\Entity\User;
use App\Entity\Vault;
use App\Enum\SecretType;
use Symfony\Bundle\FrameworkBundle\Test\KernelTestCase;
use Symfony\Component\Security\Core\Authentication\Token\Storage\TokenStorageInterface;
use Symfony\Component\Security\Core\Authentication\Token\UsernamePasswordToken;
use Symfony\Component\Security\Core\Authorization\AuthorizationCheckerInterface;

/**
 * Voter OWN replicado sobre Vault/Secret/Folder (decisión Phase 3,
 * ADR-008): concede al dueño del recurso y deniega a cualquiera otro.
 * Los servicios combinan este denegar con 404 (openapi NotFound).
 */
final class OwnedResourceVoterTest extends KernelTestCase
{
    private TokenStorageInterface $tokenStorage;
    private AuthorizationCheckerInterface $checker;

    protected function setUp(): void
    {
        self::bootKernel();

        $this->tokenStorage = self::getContainer()->get(TokenStorageInterface::class);
        $this->checker = self::getContainer()->get(AuthorizationCheckerInterface::class);
    }

    public function testOwnerIsGrantedOnVaultFolderAndSecret(): void
    {
        $owner = $this->impersonate('owner@example.com');
        $resources = $this->resourcesOf($owner);

        foreach ($resources as $subject) {
            self::assertTrue($this->checker->isGranted('OWN', $subject), $subject::class);
        }
    }

    public function testForeignUserIsDeniedOnEveryResource(): void
    {
        $owner = (new User())->setEmail('owner@example.com');
        $resources = $this->resourcesOf($owner);

        $this->impersonate('intruder@example.com');

        foreach ($resources as $subject) {
            self::assertFalse($this->checker->isGranted('OWN', $subject), $subject::class);
        }
    }

    public function testUnauthenticatedTokenGrantsNothing(): void
    {
        $owner = (new User())->setEmail('owner@example.com');
        $resources = $this->resourcesOf($owner);

        $this->tokenStorage->setToken(null);

        foreach ($resources as $subject) {
            self::assertFalse($this->checker->isGranted('OWN', $subject), $subject::class);
        }
    }

    public function testVoterIgnoresUnrelatedSubjects(): void
    {
        $owner = $this->impersonate('owner@example.com');

        // UserVoter (Phase 3) cubre UserInterface; este voter no debe
        // opinar sobre otros atributos
        self::assertFalse($this->checker->isGranted('VIEW', $this->resourcesOf($owner)[0]));
    }

    private function impersonate(string $email): User
    {
        $user = (new User())->setEmail($email);
        $this->tokenStorage->setToken(new UsernamePasswordToken($user, 'api', $user->getRoles()));

        return $user;
    }

    /** @return array<int, object> vault, folder y secret del dueño */
    private function resourcesOf(User $owner): array
    {
        $vault = new Vault('11111111-2222-4333-8444-555555555555');
        $vault->setUser($owner);

        $folder = new Folder('aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeeee');
        $folder->setVault($vault);

        $secret = new Secret('99999999-8888-4777-8666-555555555555', $vault, SecretType::Password);

        return [$vault, $folder, $secret];
    }
}
