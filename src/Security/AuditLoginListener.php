<?php

namespace App\Security;

use App\Entity\User;
use App\Enum\AuditEventType;
use App\Repository\UserRepository;
use App\Service\Audit;
use Symfony\Component\EventDispatcher\Attribute\AsEventListener;
use Symfony\Component\Security\Core\AuthenticationEvents;
use Symfony\Component\Security\Core\Event\AuthenticationSuccessEvent;
use Symfony\Component\Security\Http\Authenticator\Passport\Badge\UserBadge;
use Symfony\Component\Security\Http\Event\LoginFailureEvent;

/**
 * Escritor de los eventos de login del audit (ADR-016). Ambos eventos los
 * dispara AuthenticatorManager (verificado en vendor/security-http), así
 * que sirven para nuestro LoginAuthenticator custom.
 *
 * LoginFailed con email de cuenta existente se asocia al usuario; con
 * email inexistente queda como fila anónima (user_id NULL, MODEL.md).
 */
final class AuditLoginListener
{
    public function __construct(
        private readonly Audit $audit,
        private readonly UserRepository $users,
    ) {
    }

    // AuthenticatorManager despacha este evento con el nombre de la
    // constante AuthenticationEvents::AUTHENTICATION_SUCCESS, no con el
    // de la clase: registrado bajo el FQCN nunca se invocaría (lo
    // comprobamos con debug:event-dispatcher, Phase 7).
    #[AsEventListener(event: AuthenticationEvents::AUTHENTICATION_SUCCESS)]
    public function onLoginSuccess(AuthenticationSuccessEvent $event): void
    {
        $user = $event->getAuthenticationToken()->getUser();

        if ($user instanceof User) {
            $this->audit->record(AuditEventType::LoginSucceeded, $user);
        }
    }

    #[AsEventListener]
    public function onLoginFailure(LoginFailureEvent $event): void
    {
        $identifier = $this->attemptedEmail($event);
        $user = null === $identifier
            ? null
            : $this->users->findOneBy(['email' => strtolower(trim($identifier))]);

        $this->audit->record(AuditEventType::LoginFailed, $user instanceof User ? $user : null);
    }

    /**
     * Email intentado en un fallo de login. Nuestro LoginAuthenticator
     * lanza la excepción ANTES de construir el passport (verificador
     * incorrecto, email inexistente, payload inválido), así que
     * LoginFailureEvent llega con passport a null: entonces se lee del
     * cuerpo de la petición (LoginRequest de openapi.yaml).
     */
    private function attemptedEmail(LoginFailureEvent $event): ?string
    {
        $badge = $event->getPassport()?->getBadge(UserBadge::class);

        if ($badge instanceof UserBadge) {
            return $badge->getUserIdentifier();
        }

        $data = json_decode($event->getRequest()->getContent(), true);

        return \is_array($data) && isset($data['email']) && \is_string($data['email']) ? $data['email'] : null;
    }
}
