<?php

namespace App\Entity;

use Doctrine\ORM\Mapping as ORM;

/**
 * Timestamps comunes a todas las entidades (MODEL.md: DATETIME(6)).
 * Los atributos de Doctrine sobre propiedades de un trait se leen
 * como si fueran de la clase que lo usa.
 *
 * OJO: los callbacks #[PrePersist]/#[PreUpdate] solo se disparan si la
 * clase que usa el trait declara #[ORM\HasLifecycleCallbacks].
 */
trait TimestampableTrait
{
    // precision: 6 documenta la intención (MODEL.md D5) pero DBAL no la
    // emite en el DDL; el DATETIME(6) se aplica en el SQL de migraciones
    // (ver docblock de DateTimeMicroImmutableType)
    #[ORM\Column(type: 'datetime_micro_immutable', precision: 6)]
    private ?\DateTimeImmutable $createdAt = null;

    #[ORM\Column(type: 'datetime_micro_immutable', precision: 6)]
    private ?\DateTimeImmutable $updatedAt = null;

    #[ORM\PrePersist]
    public function onPrePersist(): void
    {
        $now = new \DateTimeImmutable();
        $this->createdAt = $now;
        $this->updatedAt = $now;
    }

    #[ORM\PreUpdate]
    public function onPreUpdate(): void
    {
        $this->updatedAt = new \DateTimeImmutable();
    }

    public function getCreatedAt(): ?\DateTimeImmutable
    {
        return $this->createdAt;
    }

    public function getUpdatedAt(): ?\DateTimeImmutable
    {
        return $this->updatedAt;
    }
}
