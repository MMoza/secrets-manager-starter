<?php

declare(strict_types=1);

namespace DoctrineMigrations;

use Doctrine\DBAL\Schema\Schema;
use Doctrine\Migrations\AbstractMigration;

/**
 * audit_log — MODEL.md §audit_log / ADR-016 (Phase 7): eventos de
 * auditoría con solo metadata (SECURITY §7).
 */
final class Version20261006070009 extends AbstractMigration
{
    public function getDescription(): string
    {
        return 'audit_log: eventos auditables de Phase 7 (ADR-016)';
    }

    public function up(Schema $schema): void
    {
        // DATETIME(6) aplicado a mano (MODEL.md D5): el tipo custom
        // DateTimeMicroImmutableType no emite la precisión en su DDL,
        // igual que en la migración inicial
        $this->addSql('CREATE TABLE audit_log (id BIGINT AUTO_INCREMENT NOT NULL, event VARCHAR(64) NOT NULL, context JSON DEFAULT NULL, ip VARCHAR(45) DEFAULT NULL, created_at DATETIME(6) NOT NULL, user_id BIGINT DEFAULT NULL, INDEX IDX_AUDIT_USER_CREATED (user_id, created_at), INDEX IDX_F6E1C0F5A76ED395 (user_id), PRIMARY KEY (id)) DEFAULT CHARACTER SET utf8mb4');
        $this->addSql('ALTER TABLE audit_log ADD CONSTRAINT FK_F6E1C0F5A76ED395 FOREIGN KEY (user_id) REFERENCES user (id) ON DELETE CASCADE');
    }

    public function down(Schema $schema): void
    {
        $this->addSql('ALTER TABLE audit_log DROP FOREIGN KEY FK_F6E1C0F5A76ED395');
        $this->addSql('DROP TABLE audit_log');
    }
}
