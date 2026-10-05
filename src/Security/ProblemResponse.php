<?php

namespace App\Security;

use Symfony\Component\HttpFoundation\JsonResponse;
use Symfony\Component\HttpFoundation\Response;

/**
 * Errores de la API en application/problem+json (RFC 9457) con el formato
 * de openapi.yaml (schemas Problem): title, status, detail.
 */
final class ProblemResponse
{
    public static function create(int $status, string $detail): JsonResponse
    {
        $response = new JsonResponse(
            ['title' => Response::$statusTexts[$status] ?? 'Error', 'status' => $status, 'detail' => $detail],
            $status,
        );
        $response->headers->set('Content-Type', 'application/problem+json');

        return $response;
    }
}
