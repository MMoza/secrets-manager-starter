<?php

namespace App\Entity;

use App\Enum\AuditEventType;
use Doctrine\ORM\Mapping as ORM;

/**
 * Fila de auditoría (MODEL.md §audit_log, ADR-016). Solo metadata: evento,
 * propiedad, contexto de ids, IP y timestamp — jamás contenido de secretos
 * (SECURITY §7 / DOMAIN regla 7); el test de regresión de AuditTest
 * comprueba que ni títulos ni payloads aparecen aquí.
 *
 * user_id es NULL en los intentos de login con un email que no pertenece
 * a ninguna cuenta (fila anónima para investigación directa en BD: el
 * endpoint del dueño no la devuelve, tal y como quedó diseñado en MODEL.md).
 *
 * No usa TimestampableTrait: audit_log solo tiene created_at, sin
 * updated_at (MODEL.md).
 */
#[ORM\Entity]
#[ORM\Table(name: 'audit_log')]
#[ORM\Index(name: 'IDX_AUDIT_USER_CREATED', columns: ['user_id', 'created_at'])]
#[ORM\HasLifecycleCallbacks]
class AuditLog
{
    #[ORM\Id]
    #[ORM\GeneratedValue]
    #[ORM\Column(type: 'bigint')]
    private ?string $id = null;

    #[ORM\Column(type: 'string', length: 64, enumType: AuditEventType::class)]
    private AuditEventType $event;

    #[ORM\ManyToOne(targetEntity: User::class)]
    #[ORM\JoinColumn(name: 'user_id', nullable: true, onDelete: 'CASCADE')]
    private ?User $user = null;

    /**
     * @var array<string, mixed>|null solo {resourceType, resourceId} para
     *                                  eventos de secreto, NULL en login
     */
    #[ORM\Column(type: 'json', nullable: true)]
    private ?array $context = null;

    #[ORM\Column(type: 'string', length: 45, nullable: true)]
    private ?string $ip = null;

    #[ORM\Column(type: 'datetime_micro_immutable', precision: 6)]
    private ?\DateTimeImmutable $createdAt = null;

    /** @param array<string, mixed>|null $context */
    public function __construct(AuditEventType $event, ?User $user, ?array $context, ?string $ip)
    {
        $this->event = $event;
        $this->user = $user;
        $this->context = $context;
        $this->ip = $ip;
    }

    #[ORM\PrePersist]
    public function onPrePersist(): void
    {
        $this->createdAt = new \DateTimeImmutable();
    }

    public function getId(): ?string
    {
        return $this->id;
    }

    public function getEvent(): AuditEventType
    {
        return $this->event;
    }

    public function getUser(): ?User
    {
        return $this->user;
    }

    public function getContext(): ?array
    {
        return $this->context;
    }

    public function getIp(): ?string
    {
        return $this->ip;
    }

    public function getCreatedAt(): ?\DateTimeImmutable
    {
        return $this->createdAt;
    }
}
