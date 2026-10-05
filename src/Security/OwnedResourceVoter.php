<?php

namespace App\Security;

use App\Entity\Folder;
use App\Entity\Secret;
use App\Entity\Vault;
use Symfony\Component\Security\Core\Authentication\Token\TokenInterface;
use Symfony\Component\Security\Core\Authorization\Voter\Vote;
use Symfony\Component\Security\Core\Authorization\Voter\Voter;
use Symfony\Component\Security\Core\User\UserInterface;

/**
 * Voter OWN sobre recursos del vault (decisión Phase 3: replicar el
 * patrón sobre Vault/Secret). Un recurso de otro usuario se responde
 * 404, nunca 403 (openapi NotFound: «inexistente o de otro usuario») —
 * el servicio combina este voter con el 404.
 */
final class OwnedResourceVoter extends Voter
{
    protected function supports(string $attribute, mixed $subject): bool
    {
        return 'OWN' === $attribute
            && ($subject instanceof Vault || $subject instanceof Secret || $subject instanceof Folder);
    }

    protected function voteOnAttribute(string $attribute, mixed $subject, TokenInterface $token, ?Vote $vote = null): bool
    {
        $currentUser = $token->getUser();

        if (!$currentUser instanceof UserInterface) {
            return false;
        }

        $owner = match (true) {
            $subject instanceof Vault => $subject->getUser(),
            $subject instanceof Secret, $subject instanceof Folder => $subject->getVault()?->getUser(),
            default => null,
        };

        return $owner instanceof UserInterface
            && $currentUser->getUserIdentifier() === $owner->getUserIdentifier();
    }
}
