<?php

namespace App\Tests\Security;

use App\Entity\User;
use Symfony\Bundle\FrameworkBundle\Test\KernelTestCase;
use Symfony\Component\Security\Core\Authentication\Token\Storage\TokenStorageInterface;
use Symfony\Component\Security\Core\Authentication\Token\UsernamePasswordToken;
use Symfony\Component\Security\Core\Authorization\AuthorizationCheckerInterface;

/**
 * Voter de ejemplo (decisión Phase 3): OWN concede sobre la identidad del
 * propio usuario y deniega sobre la de otros. Phase 5 aplicará el mismo
 * patrón a Vault/Secret.
 */
final class UserVoterTest extends KernelTestCase
{
    public function testOwnUserIsGrantedAndOtherUserIsDenied(): void
    {
        self::bootKernel();

        $tokenStorage = self::getContainer()->get(TokenStorageInterface::class);
        $checker = self::getContainer()->get(AuthorizationCheckerInterface::class);

        $currentUser = (new User())->setEmail('owner@example.com');
        $otherUser = (new User())->setEmail('intruder@example.com');

        $tokenStorage->setToken(new UsernamePasswordToken($currentUser, 'api', $currentUser->getRoles()));

        self::assertTrue($checker->isGranted('OWN', $currentUser));
        self::assertFalse($checker->isGranted('OWN', $otherUser));
    }

    public function testUnauthenticatedTokenGrantsNothing(): void
    {
        self::bootKernel();

        $tokenStorage = self::getContainer()->get(TokenStorageInterface::class);
        $checker = self::getContainer()->get(AuthorizationCheckerInterface::class);

        $tokenStorage->setToken(null);

        self::assertFalse($checker->isGranted('OWN', (new User())->setEmail('owner@example.com')));
    }
}
