<?php

namespace App\Controller;

use App\Dto\FolderCreateRequest;
use App\Dto\FolderRenameRequest;
use App\Dto\VaultQuery;
use App\Service\FolderService;
use Symfony\Bundle\FrameworkBundle\Controller\AbstractController;
use Symfony\Component\HttpFoundation\JsonResponse;
use Symfony\Component\HttpFoundation\Response;
use Symfony\Component\HttpKernel\Attribute\MapQueryString;
use Symfony\Component\HttpKernel\Attribute\MapRequestPayload;
use Symfony\Component\Routing\Attribute\Route;

/**
 * Endpoints de carpetas según openapi.yaml (tag folders). Al borrar,
 * los secretos vuelven a la raíz del vault (FK SET NULL, MODEL D3).
 */
#[Route('/api/folders')]
final class FolderController extends AbstractController
{
    private const UUID = '[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}';

    public function __construct(
        private readonly FolderService $folderService,
    ) {
    }

    #[Route('', name: 'folder_list', methods: ['GET'])]
    public function list(#[MapQueryString(validationFailedStatusCode: Response::HTTP_UNPROCESSABLE_ENTITY)] VaultQuery $query): JsonResponse
    {
        return $this->json($this->folderService->listByVault($query->vaultId));
    }

    #[Route('', name: 'folder_create', methods: ['POST'])]
    public function create(#[MapRequestPayload] FolderCreateRequest $payload): JsonResponse
    {
        return $this->json($this->folderService->create($payload), Response::HTTP_CREATED);
    }

    #[Route('/{folderId}', name: 'folder_rename', methods: ['PUT'], requirements: ['folderId' => self::UUID])]
    public function rename(string $folderId, #[MapRequestPayload] FolderRenameRequest $payload): JsonResponse
    {
        return $this->json($this->folderService->rename($folderId, $payload));
    }

    #[Route('/{folderId}', name: 'folder_delete', methods: ['DELETE'], requirements: ['folderId' => self::UUID])]
    public function delete(string $folderId): Response
    {
        $this->folderService->delete($folderId);

        return new Response(null, Response::HTTP_NO_CONTENT);
    }
}
