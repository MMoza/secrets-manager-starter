<?php

namespace App\Security;

use Symfony\Component\EventDispatcher\Attribute\AsEventListener;
use Symfony\Component\HttpFoundation\Response;
use Symfony\Component\Security\Http\Event\LogoutEvent;

/**
 * El logout del firewall 'api' (security.yaml) invalida la sesión y
 * despacha LogoutEvent. Este listener responde 204 sin cuerpo como exige
 * openapi /auth/logout (idempotente), y va por delante de
 * DefaultLogoutListener (prioridad 64), que redirigiría a '/'.
 */
final class LogoutResponseListener
{
    #[AsEventListener(event: LogoutEvent::class, priority: 128)]
    public function onLogout(LogoutEvent $event): void
    {
        $event->setResponse(new Response(null, Response::HTTP_NO_CONTENT));
    }
}
