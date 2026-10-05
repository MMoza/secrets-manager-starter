<?php

namespace App\Controller;

use App\Dto\VaultCreateRequest;
use App\Entity\User;
use App\Service\VaultService;
use Symfony\Bundle\FrameworkBundle\Controller\AbstractController;
use Symfony\Component\HttpFoundation\JsonResponse;
use Symfony\Component\HttpFoundation\Response;
use Symfony\Component\HttpKernel\Attribute\MapRequestPayload;
use Symfony\Component\Routing\Attribute\Route;

/**
 * Endpoints de vaults según openapi.yaml (tag vaults). Controller
 * delgado: delega en VaultService, que aplica el voter OWN (404 para
 * recursos ajenos). El CSRF lo cubre XsrfSubscriber en toda mutación.
 */
#[Route('/api/vaults')]
final class VaultController extends AbstractController
{
    private const UUID = '[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}';

    public function __construct(
        private readonly VaultService $vaultService,
    ) {
    }

    #[Route('', name: 'vault_list', methods: ['GET'])]
    public function list(): JsonResponse
    {
        return $this->json($this->vaultService->list($this->user()));
    }

    #[Route('', name: 'vault_create', methods: ['POST'])]
    public function create(#[MapRequestPayload] VaultCreateRequest $payload): JsonResponse
    {
        return $this->json($this->vaultService->create($this->user(), $payload), Response::HTTP_CREATED);
    }

    #[Route('/{vaultId}', name: 'vault_get', methods: ['GET'], requirements: ['vaultId' => self::UUID])]
    public function get(string $vaultId): JsonResponse
    {
        return $this->json($this->vaultService->get($vaultId));
    }

    private function user(): User
    {
        $user = $this->getUser();
        \assert($user instanceof User);

        return $user;
    }
}
