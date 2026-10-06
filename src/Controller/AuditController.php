<?php

namespace App\Controller;

use App\Dto\AuditLogPageResponse;
use App\Dto\AuditPageQuery;
use App\Entity\User;
use App\Repository\AuditLogRepository;
use Symfony\Bundle\FrameworkBundle\Controller\AbstractController;
use Symfony\Component\HttpFoundation\JsonResponse;
use Symfony\Component\HttpFoundation\Response;
use Symfony\Component\HttpKernel\Attribute\MapQueryString;
use Symfony\Component\Routing\Attribute\Route;

/**
 * Endpoint de auditoría según openapi.yaml (tag audit). Controller
 * delgado: la query filtra por el usuario autenticado, así que no hay
 * recurso ajeno que resolver — solo 401 sin sesión (JsonEntryPoint).
 * GET no lleva CSRF (XsrfSubscriber solo cubre mutaciones).
 */
#[Route('/api/audit')]
final class AuditController extends AbstractController
{
    public function __construct(
        private readonly AuditLogRepository $auditLogs,
    ) {
    }

    #[Route('', name: 'audit_list', methods: ['GET'])]
    public function list(#[MapQueryString(validationFailedStatusCode: Response::HTTP_UNPROCESSABLE_ENTITY)] AuditPageQuery $query): JsonResponse
    {
        $page = $this->auditLogs->pageFor($this->user(), $query->page, $query->pageSize);

        return $this->json(AuditLogPageResponse::create(
            $page['items'],
            $query->page,
            $query->pageSize,
            $page['total'],
        ));
    }

    private function user(): User
    {
        $user = $this->getUser();
        \assert($user instanceof User);

        return $user;
    }
}
