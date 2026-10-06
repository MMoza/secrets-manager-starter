<?php

namespace App\MessageHandler;

use App\Entity\AuditLog;
use App\Entity\User;
use App\Message\AuditLogMessage;
use Doctrine\ORM\EntityManagerInterface;
use Symfony\Component\Messenger\Attribute\AsMessageHandler;

/**
 * Persiste una fila de audit_log (MODEL.md §audit_log, ADR-016).
 *
 * En dev/test el transporte es sync y este handler corre dentro de la
 * propia request: si el INSERT falla, la request falla (fail-loud, es lo
 * que queremos ver en desarrollo). En producción el transporte doctrine
 * reintenta el mensaje.
 */
#[AsMessageHandler]
final class AuditLogMessageHandler
{
    public function __construct(
        private readonly EntityManagerInterface $entityManager,
    ) {
    }

    public function __invoke(AuditLogMessage $message): void
    {
        // getReference: el usuario existe (acaba de autenticarse o de
        // mutar un secreto); evitamos una query extra y la FK se
        // resuelve en el flush.
        $user = $message->userId === null
            ? null
            : $this->entityManager->getReference(User::class, $message->userId);

        $this->entityManager->persist(new AuditLog($message->event, $user, $message->context, $message->ip));
        $this->entityManager->flush();
    }
}
