<?php

namespace App\Controller;

use App\Dto\SecretCreateRequest;
use App\Dto\SecretUpdateRequest;
use App\Dto\VaultQuery;
use App\Service\SecretService;
use Symfony\Bundle\FrameworkBundle\Controller\AbstractController;
use Symfony\Component\HttpFoundation\JsonResponse;
use Symfony\Component\HttpFoundation\Response;
use Symfony\Component\HttpKernel\Attribute\MapQueryString;
use Symfony\Component\HttpKernel\Attribute\MapRequestPayload;
use Symfony\Component\Routing\Attribute\Route;

/**
 * Endpoints de secretos según openapi.yaml (tag secrets). El listado se
 * segmenta por vault (?vaultId); el filtrado por carpeta y la búsqueda
 * son de cliente (DOMAIN regla 10).
 */
#[Route('/api/secrets')]
final class SecretController extends AbstractController
{
    private const UUID = '[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}';

    public function __construct(
        private readonly SecretService $secretService,
    ) {
    }

    #[Route('', name: 'secret_list', methods: ['GET'])]
    public function list(#[MapQueryString(validationFailedStatusCode: Response::HTTP_UNPROCESSABLE_ENTITY)] VaultQuery $query): JsonResponse
    {
        return $this->json($this->secretService->listByVault($query->vaultId));
    }

    #[Route('', name: 'secret_create', methods: ['POST'])]
    public function create(#[MapRequestPayload] SecretCreateRequest $payload): JsonResponse
    {
        return $this->json($this->secretService->create($payload), Response::HTTP_CREATED);
    }

    #[Route('/{secretId}', name: 'secret_get', methods: ['GET'], requirements: ['secretId' => self::UUID])]
    public function get(string $secretId): JsonResponse
    {
        return $this->json($this->secretService->get($secretId));
    }

    #[Route('/{secretId}', name: 'secret_update', methods: ['PUT'], requirements: ['secretId' => self::UUID])]
    public function update(string $secretId, #[MapRequestPayload] SecretUpdateRequest $payload): JsonResponse
    {
        return $this->json($this->secretService->update($secretId, $payload));
    }

    #[Route('/{secretId}', name: 'secret_delete', methods: ['DELETE'], requirements: ['secretId' => self::UUID])]
    public function delete(string $secretId): Response
    {
        $this->secretService->delete($secretId);

        return new Response(null, Response::HTTP_NO_CONTENT);
    }
}
