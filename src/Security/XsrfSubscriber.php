<?php

namespace App\Security;

use Symfony\Component\EventDispatcher\EventSubscriberInterface;
use Symfony\Component\HttpFoundation\Cookie;
use Symfony\Component\HttpFoundation\Request;
use Symfony\Component\HttpFoundation\Response;
use Symfony\Component\HttpKernel\Event\RequestEvent;
use Symfony\Component\HttpKernel\Event\ResponseEvent;
use Symfony\Component\HttpKernel\Exception\HttpException;
use Symfony\Component\HttpKernel\KernelEvents;

/**
 * CSRF de doble cookie (openapi XsrfToken): el servidor emite la cookie
 * legible por JavaScript XSRF-TOKEN y el cliente la devuelve en la
 * cabecera X-XSRF-TOKEN en toda mutación autenticada.
 *
 * Nota: se evaluó el SameOriginCsrfTokenManager del framework, pero su
 * contrato es inverso (el cliente genera el token); el contrato de
 * openapi.yaml manda que lo emita el servidor. Sin symfony/security-csrf:
 * hash_equals sobre par cookie/cabecera es suficiente con SameSite=Lax.
 */
final class XsrfSubscriber implements EventSubscriberInterface
{
    public const COOKIE = 'XSRF-TOKEN';
    public const HEADER = 'X-XSRF-TOKEN';

    /** Endpoints sin XSRF: se documentan en openapi (auth es pre-sesión
     * o, en logout, solo opera sobre la sesión propia del emisor). */
    private const EXEMPT = '#^/api/auth/(prelogin|register|login|logout)$#';

    public static function getSubscribedEvents(): array
    {
        return [
            // Prioridad 0: tras el router (32) y el firewall (8), solo se
            // evalúa si la petición tiene ruta válida
            KernelEvents::REQUEST => 'onKernelRequest',
            KernelEvents::RESPONSE => 'onKernelResponse',
        ];
    }

    public function onKernelRequest(RequestEvent $event): void
    {
        if (!$event->isMainRequest()) {
            return;
        }

        $request = $event->getRequest();

        if (!str_starts_with($request->getPathInfo(), '/api')
            || \in_array($request->getMethod(), ['GET', 'HEAD', 'OPTIONS'], true)
            || preg_match(self::EXEMPT, $request->getPathInfo())
        ) {
            return;
        }

        $cookie = $request->cookies->get(self::COOKIE);
        $header = $request->headers->get(self::HEADER);

        if (!\is_string($cookie) || !\is_string($header) || '' === $cookie || !hash_equals($cookie, $header)) {
            throw new HttpException(Response::HTTP_FORBIDDEN, 'Missing or invalid CSRF token');
        }
    }

    public function onKernelResponse(ResponseEvent $event): void
    {
        if (!$event->isMainRequest()) {
            return;
        }

        $request = $event->getRequest();

        if (!str_starts_with($request->getPathInfo(), '/api')) {
            return;
        }

        // En logout se rota siempre el token (no reutilizar tras cerrar
        // sesión); en el resto de respuestas solo se emite si falta
        $isLogout = '/api/auth/logout' === $request->getPathInfo();
        if (!$isLogout && $request->cookies->has(self::COOKIE)) {
            return;
        }

        $event->getResponse()->headers->setCookie(Cookie::create(
            self::COOKIE,
            bin2hex(random_bytes(32)),
            expire: time() + 3600,
            path: '/',
            secure: $request->isSecure(),
            httpOnly: false, // legible por JavaScript (doble cookie)
            sameSite: Cookie::SAMESITE_LAX,
        ));
    }
}
