<?php

namespace App\Security;

use Symfony\Component\Security\Core\Authentication\Token\TokenInterface;
use Symfony\Component\Security\Core\Authorization\Voter\Voter;
use Symfony\Component\Security\Core\Authorization\Voter\Vote;
use Symfony\Component\Security\Core\User\UserInterface;

/**
 * Voter de ejemplo (decisión Phase 3): el atributo OWN concede sobre la
 * identidad del propio usuario. Es la base que Phase 5 replicará sobre
 * Vault/Secret (propietario = dueño del recurso).
 */
final class UserVoter extends Voter
{
    protected function supports(string $attribute, mixed $subject): bool
    {
        return 'OWN' === $attribute && $subject instanceof UserInterface;
    }

    protected function voteOnAttribute(string $attribute, mixed $subject, TokenInterface $token, ?Vote $vote = null): bool
    {
        $currentUser = $token->getUser();

        if (!$currentUser instanceof UserInterface || !$subject instanceof UserInterface) {
            return false;
        }

        return $currentUser->getUserIdentifier() === $subject->getUserIdentifier();
    }
}
