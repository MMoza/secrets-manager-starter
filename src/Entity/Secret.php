<?php

namespace App\Entity;

use App\Enum\SecretType;
use App\Repository\SecretRepository;
use Doctrine\ORM\Mapping as ORM;

/**
 * Secreto persistido — MODEL.md §1.
 *
 * Metadata en claro permitida por la regla 9: id, type, favorite,
 * timestamps y pertenencia. Todo lo sensible son envelopes JSON
 * cifrados con AAD {id, type, vaultId, v} (ADR-005).
 *
 * folder_id es SET NULL al borrar la carpeta (decisión D3): el
 * borrado de contenido siempre es explícito (DOMAIN regla 6).
 */
#[ORM\Entity(repositoryClass: SecretRepository::class)]
#[ORM\Table(name: 'secret')]
#[ORM\HasLifecycleCallbacks]
class Secret
{
    use TimestampableTrait;

    #[ORM\Id]
    #[ORM\Column(type: 'guid')]
    private string $id;

    #[ORM\ManyToOne(targetEntity: Vault::class, inversedBy: 'secrets')]
    #[ORM\JoinColumn(name: 'vault_id', nullable: false, onDelete: 'CASCADE')]
    private ?Vault $vault = null;

    #[ORM\ManyToOne(targetEntity: Folder::class)]
    #[ORM\JoinColumn(name: 'folder_id', nullable: true, onDelete: 'SET NULL')]
    private ?Folder $folder = null;

    #[ORM\Column(type: 'string', length: 32, enumType: SecretType::class)]
    private SecretType $type;

    #[ORM\Column(type: 'boolean')]
    private bool $favorite = false;

    #[ORM\Column(type: 'json')]
    private array $encryptedTitle = [];

    #[ORM\Column(type: 'json')]
    private array $encryptedPayload = [];

    public function __construct(string $id, Vault $vault, SecretType $type)
    {
        $this->id = $id;
        $this->vault = $vault;
        $this->type = $type;
    }

    public function getId(): string
    {
        return $this->id;
    }

    public function getVault(): ?Vault
    {
        return $this->vault;
    }

    public function getFolder(): ?Folder
    {
        return $this->folder;
    }

    public function setFolder(?Folder $folder): static
    {
        $this->folder = $folder;

        return $this;
    }

    public function setVault(?Vault $vault): static
    {
        $this->vault = $vault;

        return $this;
    }

    public function setType(SecretType $type): static
    {
        $this->type = $type;

        return $this;
    }

    public function getType(): SecretType
    {
        return $this->type;
    }

    public function isFavorite(): bool
    {
        return $this->favorite;
    }

    public function setFavorite(bool $favorite): static
    {
        $this->favorite = $favorite;

        return $this;
    }

    public function getEncryptedTitle(): array
    {
        return $this->encryptedTitle;
    }

    public function setEncryptedTitle(array $encryptedTitle): static
    {
        $this->encryptedTitle = $encryptedTitle;

        return $this;
    }

    public function getEncryptedPayload(): array
    {
        return $this->encryptedPayload;
    }

    public function setEncryptedPayload(array $encryptedPayload): static
    {
        $this->encryptedPayload = $encryptedPayload;

        return $this;
    }
}
