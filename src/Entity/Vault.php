<?php

namespace App\Entity;

use App\Repository\VaultRepository;
use Doctrine\Common\Collections\ArrayCollection;
use Doctrine\Common\Collections\Collection;
use Doctrine\ORM\Mapping as ORM;

/**
 * Vault — agregado contenedor de secretos (DOMAIN §3).
 *
 * id UUID v4 generado por el CLIENTE (AAD de ADR-005).
 * encryptedName: la regla 9 no incluye el nombre de Vault en la
 * metadata en claro, así que viaja cifrado.
 */
#[ORM\Entity(repositoryClass: VaultRepository::class)]
#[ORM\Table(name: 'vault')]
#[ORM\HasLifecycleCallbacks]
class Vault
{
    use TimestampableTrait;

    #[ORM\Id]
    #[ORM\Column(type: 'guid')]
    private string $id;

    #[ORM\ManyToOne(targetEntity: User::class, inversedBy: 'vaults')]
    #[ORM\JoinColumn(name: 'user_id', nullable: false, onDelete: 'CASCADE')]
    private ?User $user = null;

    #[ORM\Column(type: 'json')]
    private array $encryptedName = [];

    /** @var Collection<int, Folder> */
    #[ORM\OneToMany(mappedBy: 'vault', targetEntity: Folder::class)]
    private Collection $folders;

    /** @var Collection<int, Secret> */
    #[ORM\OneToMany(mappedBy: 'vault', targetEntity: Secret::class)]
    private Collection $secrets;

    public function __construct(string $id)
    {
        $this->id = $id;
        $this->folders = new ArrayCollection();
        $this->secrets = new ArrayCollection();
    }

    public function getId(): string
    {
        return $this->id;
    }

    public function getUser(): ?User
    {
        return $this->user;
    }

    public function setUser(?User $user): static
    {
        $this->user = $user;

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

    /**
     * @return Collection<int, Folder>
     */
    public function getFolders(): Collection
    {
        return $this->folders;
    }

    /**
     * @return Collection<int, Secret>
     */
    public function getSecrets(): Collection
    {
        return $this->secrets;
    }
}
