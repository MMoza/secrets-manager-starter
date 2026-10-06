<?php

namespace App\Service;

use App\Entity\User;
use App\Enum\AuditEventType;
use App\Message\AuditLogMessage;
use Symfony\Component\HttpFoundation\RequestStack;
use Symfony\Component\Messenger\MessageBusInterface;

/**
 * Publica eventos de auditoría en el bus (ADR-016). La IP se captura
 * aquí, en el momento de publicar: en un worker async no hay RequestStack.
 * El mensaje solo lleva metadata — nunca títulos, payloads ni ciphertext
 * (SECURITY §7); esa garantía la comprueba AuditTest.
 */
final class Audit
{
    public function __construct(
        private readonly MessageBusInterface $messageBus,
        private readonly RequestStack $requestStack,
    ) {
    }

    /** @param array<string, mixed>|null $context solo {resourceType, resourceId} */
    public function record(AuditEventType $event, ?User $user, ?array $context = null): void
    {
        $this->messageBus->dispatch(new AuditLogMessage(
            $event,
            $user?->getId(),
            $context,
            $this->requestStack->getCurrentRequest()?->getClientIp(),
        ));
    }
}
