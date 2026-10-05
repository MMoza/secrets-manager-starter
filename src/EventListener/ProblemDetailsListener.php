<?php

namespace App\EventListener;

use App\Security\ProblemResponse;
use Symfony\Component\DependencyInjection\Attribute\Autowire;
use Symfony\Component\EventDispatcher\Attribute\AsEventListener;
use Symfony\Component\HttpFoundation\Response;
use Symfony\Component\HttpKernel\Event\ExceptionEvent;
use Symfony\Component\HttpKernel\Exception\HttpExceptionInterface;
use Symfony\Component\HttpKernel\KernelEvents;

/**
 * Toda excepción bajo /api responde en application/problem+json con el
 * formato Problem de openapi.yaml. Va en prioridad 0 (por delante del
 * ErrorListener del framework, -128): setResponse corta la propagación.
 */
final class ProblemDetailsListener
{
    public function __construct(
        #[Autowire('%kernel.debug%')]
        private readonly bool $debug,
    ) {
    }

    #[AsEventListener(event: KernelEvents::EXCEPTION)]
    public function onKernelException(ExceptionEvent $event): void
    {
        if (!$event->isMainRequest() || !str_starts_with($event->getRequest()->getPathInfo(), '/api')) {
            return;
        }

        $throwable = $event->getThrowable();

        if ($throwable instanceof HttpExceptionInterface) {
            $status = $throwable->getStatusCode();
            // Los 4xx llevan mensajes propios (validación, conflicto,
            // 404...); en prod los 5xx nunca filtran detalles internos
            $detail = $status < 500 && '' !== $throwable->getMessage()
                ? $throwable->getMessage()
                : (Response::$statusTexts[$status] ?? 'Error');
            $headers = $throwable->getHeaders();
        } else {
            $status = Response::HTTP_INTERNAL_SERVER_ERROR;
            $detail = $this->debug
                ? sprintf('%s: %s', $throwable::class, $throwable->getMessage())
                : 'Internal server error';
            $headers = [];
        }

        $response = ProblemResponse::create($status, $detail);

        // Conserva cabeceras del error original (p. ej. Retry-After del 429)
        foreach ($headers as $name => $value) {
            $response->headers->set($name, $value);
        }

        $event->setResponse($response);
    }
}
