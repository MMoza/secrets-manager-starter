<?php

namespace App\Controller;

use App\Service\HealthService;
use Symfony\Bundle\FrameworkBundle\Controller\AbstractController;
use Symfony\Component\HttpFoundation\JsonResponse;
use Symfony\Component\Routing\Attribute\Route;

/**
 * API mínima de Phase 1: el controller es delgado (ARCHITECTURE.md §3)
 * y delega en un servicio resuelto por inyección de dependencias.
 */
final class HealthController extends AbstractController
{
    public function __construct(
        private readonly HealthService $healthService,
    ) {
    }

    #[Route('/api/health', name: 'api_health', methods: ['GET'])]
    public function __invoke(): JsonResponse
    {
        return $this->json($this->healthService->report());
    }
}
