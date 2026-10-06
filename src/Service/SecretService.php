<?php

namespace App\Service;

use App\Dto\SecretCreateRequest;
use App\Dto\SecretResponse;
use App\Dto\SecretUpdateRequest;
use App\Entity\Folder;
use App\Entity\Secret;
use App\Entity\User;
use App\Entity\Vault;
use App\Enum\AuditEventType;
use App\Repository\FolderRepository;
use App\Repository\SecretRepository;
use Doctrine\DBAL\Exception\UniqueConstraintViolationException;
use Doctrine\ORM\EntityManagerInterface;
use Symfony\Bundle\SecurityBundle\Security;
use Symfony\Component\HttpKernel\Exception\NotFoundHttpException;
use Symfony\Component\HttpKernel\Exception\UnprocessableEntityHttpException;
use Symfony\Component\Security\Core\Authorization\AuthorizationCheckerInterface;

/**
 * Casos de uso de secretos (openapi tag secrets). El servidor solo ve
 * envelopes y metadata estructural; validar un folderId significa
 * comprobar que cuelga del vault declarado (422), nunca inspeccionar el
 * contenido. Crear, modificar y borrar publica un evento de audit
 * (ADR-016) con solo el id del recurso.
 */
final class SecretService
{
    public function __construct(
        private readonly EntityManagerInterface $entityManager,
        private readonly SecretRepository $secrets,
        private readonly FolderRepository $folders,
        private readonly VaultService $vaults,
        private readonly AuthorizationCheckerInterface $authorization,
        private readonly Audit $audit,
        private readonly Security $security,
    ) {
    }

    /** @return SecretResponse[] secretos de un vault propio (404 si no) */
    public function listByVault(string $vaultId): array
    {
        $vault = $this->vaults->requireOwned($vaultId);

        return array_map(
            SecretResponse::fromSecret(...),
            $this->secrets->findBy(['vault' => $vault], ['createdAt' => 'ASC']),
        );
    }

    public function create(SecretCreateRequest $payload): SecretResponse
    {
        $vault = $this->vaults->requireOwned($payload->vaultId);

        $secret = new Secret($payload->id, $vault, $payload->type);
        $secret->setFolder($this->resolveFolder($payload->folderId, $vault));
        $secret->setFavorite($payload->favorite);
        $secret->setEncryptedTitle($payload->encryptedTitle->toArray());
        $secret->setEncryptedPayload($payload->encryptedPayload->toArray());

        $this->entityManager->persist($secret);

        try {
            $this->entityManager->flush();
        } catch (UniqueConstraintViolationException) {
            throw new UnprocessableEntityHttpException('Secret id already exists');
        }

        $this->auditSecret(AuditEventType::SecretCreated, $secret);

        return SecretResponse::fromSecret($secret);
    }

    public function get(string $secretId): SecretResponse
    {
        return SecretResponse::fromSecret($this->requireOwnedSecret($secretId));
    }

    public function update(string $secretId, SecretUpdateRequest $payload): SecretResponse
    {
        $secret = $this->requireOwnedSecret($secretId);

        // Mismo vault = el que ya tiene (OWN); vault distinto se resuelve
        // con OWN también: mover a un vault ajeno responde 404
        $vault = $payload->vaultId === $secret->getVault()?->getId()
            ? $secret->getVault()
            : $this->vaults->requireOwned($payload->vaultId);
        \assert($vault instanceof Vault);

        $secret->setVault($vault);
        $secret->setFolder($this->resolveFolder($payload->folderId, $vault));
        $secret->setType($payload->type);
        $secret->setFavorite($payload->favorite);
        $secret->setEncryptedTitle($payload->encryptedTitle->toArray());
        $secret->setEncryptedPayload($payload->encryptedPayload->toArray());

        $this->entityManager->flush();

        $this->auditSecret(AuditEventType::SecretUpdated, $secret);

        return SecretResponse::fromSecret($secret);
    }

    public function delete(string $secretId): void
    {
        $secret = $this->requireOwnedSecret($secretId);

        $this->entityManager->remove($secret);
        $this->entityManager->flush();

        $this->auditSecret(AuditEventType::SecretDeleted, $secret);
    }

    /**
     * Publica el evento con solo {resourceType, resourceId} — ni títulos
     * ni payloads (SECURITY §7). Sin actor autenticado (un comando CLI)
     * no hay a quién atribuirlo: se omite el evento en lugar de crear
     * una fila anónima que nadie podría ver.
     */
    private function auditSecret(AuditEventType $event, Secret $secret): void
    {
        $user = $this->security->getUser();

        if ($user instanceof User) {
            $this->audit->record($event, $user, [
                'resourceType' => 'secret',
                'resourceId' => $secret->getId(),
            ]);
        }
    }

    private function requireOwnedSecret(string $secretId): Secret
    {
        $secret = $this->secrets->find($secretId);

        if (!$secret instanceof Secret || !$this->authorization->isGranted('OWN', $secret)) {
            throw new NotFoundHttpException('Secret not found');
        }

        return $secret;
    }

    /** folderId null = raíz; si viene, debe existir y colgar del vault. */
    private function resolveFolder(?string $folderId, Vault $vault): ?Folder
    {
        if (null === $folderId) {
            return null;
        }

        $folder = $this->folders->find($folderId);

        if (!$folder instanceof Folder || $folder->getVault()?->getId() !== $vault->getId()) {
            throw new UnprocessableEntityHttpException('Folder does not belong to this vault');
        }

        return $folder;
    }
}
