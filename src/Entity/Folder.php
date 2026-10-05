<?php

namespace App\Entity;

use App\Repository\FolderRepository;
use Doctrine\ORM\Mapping as ORM;

/**
 * Carpeta de un Vault — MODEL.md: id UUID de cliente, nombre cifrado,
 * plano en MVP (sin subcarpetas, decisión D1/D2).
 */
#[ORM\Entity(repositoryClass: FolderRepository::class)]
#[ORM\Table(name: 'folder')]
#[ORM\HasLifecycleCallbacks]
class Folder
{
    use TimestampableTrait;

    #[ORM\Id]
    #[ORM\Column(type: 'guid')]
    private string $id;

    #[ORM\ManyToOne(targetEntity: Vault::class, inversedBy: 'folders')]
    #[ORM\JoinColumn(name: 'vault_id', nullable: false, onDelete: 'CASCADE')]
    private ?Vault $vault = null;

    #[ORM\Column(type: 'json')]
    private array $encryptedName = [];

    public function __construct(string $id)
    {
        $this->id = $id;
    }

    public function getId(): string
    {
        return $this->id;
    }

    public function getVault(): ?Vault
    {
        return $this->vault;
    }

    public function setVault(?Vault $vault): static
    {
        $this->vault = $vault;

        return $this;
    }

    public function getEncryptedName(): array
    {
        return $this->encryptedName;
    }

    public function setEncryptedName(array $encryptedName): static
    {
        $this->encryptedName = $encryptedName;

        return $this;
    }
}
