<?php

namespace App\Entity;

use App\Repository\UserRepository;
use Doctrine\Common\Collections\ArrayCollection;
use Doctrine\Common\Collections\Collection;
use Doctrine\ORM\Mapping as ORM;
use Symfony\Component\Security\Core\User\PasswordAuthenticatedUserInterface;
use Symfony\Component\Security\Core\User\UserInterface;

/**
 * Cuenta de usuario — MODEL.md §1.
 *
 * Zero-knowledge (ADR-002/003/004): aquí NO hay contraseña en claro.
 * Solo el hash Argon2id del verificador, los salt/params de ambas
 * rutas KDF y la Vault Key envuelta.
 */
#[ORM\Entity(repositoryClass: UserRepository::class)]
#[ORM\Table(name: 'user')]
#[ORM\HasLifecycleCallbacks]
class User implements UserInterface, PasswordAuthenticatedUserInterface
{
    use TimestampableTrait;

    #[ORM\Id]
    #[ORM\GeneratedValue]
    #[ORM\Column(type: 'bigint')]
    private ?string $id = null;

    #[ORM\Column(type: 'string', length: 255, unique: true)]
    private ?string $email = null;

    #[ORM\Column(type: 'string', length: 255)]
    private ?string $verifierHash = null;

    // Ruta de autenticación (ADR-004): nunca compartir con la de cifrado

    #[ORM\Column(type: 'string', length: 64)]
    private ?string $authKdfSalt = null;

    #[ORM\Column(type: 'integer')]
    private ?int $authKdfMemory = null;

    #[ORM\Column(type: 'integer')]
    private ?int $authKdfTime = null;

    #[ORM\Column(type: 'integer')]
    private ?int $authKdfThreads = null;

    // Ruta de cifrado (ADR-004)

    #[ORM\Column(type: 'string', length: 64)]
    private ?string $encKdfSalt = null;

    #[ORM\Column(type: 'integer')]
    private ?int $encKdfMemory = null;

    #[ORM\Column(type: 'integer')]
    private ?int $encKdfTime = null;

    #[ORM\Column(type: 'integer')]
    private ?int $encKdfThreads = null;

    /** Envelope AES-GCM de la Vault Key (ADR-003). */
    #[ORM\Column(type: 'json')]
    private array $wrappedVaultKey = [];

    /** @var Collection<int, Vault> */
    #[ORM\OneToMany(mappedBy: 'user', targetEntity: Vault::class)]
    private Collection $vaults;

    public function __construct()
    {
        $this->vaults = new ArrayCollection();
    }

    public function getId(): ?string
    {
        return $this->id;
    }

    // --- Symfony Security (ADR-002) ---

    public function getUserIdentifier(): string
    {
        return (string) $this->email;
    }

    public function getRoles(): array
    {
        return ['ROLE_USER'];
    }

    public function eraseCredentials(): void
    {
        // El servidor nunca tiene credenciales en claro que borrar:
        // recibe el verificador derivado en cliente, no la Master Password
    }

    /**
     * Hash Argon2id del verificador (no la contraseña) — es lo que el
     * hasher verifica en el login.
     */
    public function getPassword(): string
    {
        return (string) $this->verifierHash;
    }

    public function getEmail(): ?string
    {
        return $this->email;
    }

    public function setEmail(string $email): static
    {
        $this->email = $email;

        return $this;
    }

    public function getVerifierHash(): ?string
    {
        return $this->verifierHash;
    }

    public function setVerifierHash(string $verifierHash): static
    {
        $this->verifierHash = $verifierHash;

        return $this;
    }

    public function getAuthKdfSalt(): ?string
    {
        return $this->authKdfSalt;
    }

    public function setAuthKdfSalt(string $authKdfSalt): static
    {
        $this->authKdfSalt = $authKdfSalt;

        return $this;
    }

    public function getAuthKdfMemory(): ?int
    {
        return $this->authKdfMemory;
    }

    public function setAuthKdfMemory(int $authKdfMemory): static
    {
        $this->authKdfMemory = $authKdfMemory;

        return $this;
    }

    public function getAuthKdfTime(): ?int
    {
        return $this->authKdfTime;
    }

    public function setAuthKdfTime(int $authKdfTime): static
    {
        $this->authKdfTime = $authKdfTime;

        return $this;
    }

    public function getAuthKdfThreads(): ?int
    {
        return $this->authKdfThreads;
    }

    public function setAuthKdfThreads(int $authKdfThreads): static
    {
        $this->authKdfThreads = $authKdfThreads;

        return $this;
    }

    public function getEncKdfSalt(): ?string
    {
        return $this->encKdfSalt;
    }

    public function setEncKdfSalt(string $encKdfSalt): static
    {
        $this->encKdfSalt = $encKdfSalt;

        return $this;
    }

    public function getEncKdfMemory(): ?int
    {
        return $this->encKdfMemory;
    }

    public function setEncKdfMemory(int $encKdfMemory): static
    {
        $this->encKdfMemory = $encKdfMemory;

        return $this;
    }

    public function getEncKdfTime(): ?int
    {
        return $this->encKdfTime;
    }

    public function setEncKdfTime(int $encKdfTime): static
    {
        $this->encKdfTime = $encKdfTime;

        return $this;
    }

    public function getEncKdfThreads(): ?int
    {
        return $this->encKdfThreads;
    }

    public function setEncKdfThreads(int $encKdfThreads): static
    {
        $this->encKdfThreads = $encKdfThreads;

        return $this;
    }

    public function getWrappedVaultKey(): array
    {
        return $this->wrappedVaultKey;
    }

    public function setWrappedVaultKey(array $wrappedVaultKey): static
    {
        $this->wrappedVaultKey = $wrappedVaultKey;

        return $this;
    }

    /**
     * @return Collection<int, Vault>
     */
    public function getVaults(): Collection
    {
        return $this->vaults;
    }

    public function addVault(Vault $vault): static
    {
        if (!$this->vaults->contains($vault)) {
            $this->vaults->add($vault);
            $vault->setUser($this);
        }

        return $this;
    }
}
