<?php

declare(strict_types=1);

namespace DoctrineMigrations;

use Doctrine\DBAL\Schema\Schema;
use Doctrine\Migrations\AbstractMigration;

/**
 * Auto-generated Migration: Please modify to your needs!
 */
final class Version20261005193638 extends AbstractMigration
{
    public function getDescription(): string
    {
        return '';
    }

    public function up(Schema $schema): void
    {
        // DATETIME(6) aplicado a mano (MODEL.md D5): el tipo custom
        // DateTimeMicroImmutableType no emite la precisión en su DDL
        $this->addSql('CREATE TABLE folder (id CHAR(36) NOT NULL, encrypted_name JSON NOT NULL, created_at DATETIME(6) NOT NULL, updated_at DATETIME(6) NOT NULL, vault_id CHAR(36) NOT NULL, INDEX IDX_ECA209CD58AC2DF8 (vault_id), PRIMARY KEY (id)) DEFAULT CHARACTER SET utf8mb4');
        $this->addSql('CREATE TABLE secret (id CHAR(36) NOT NULL, type VARCHAR(32) NOT NULL, favorite TINYINT NOT NULL, encrypted_title JSON NOT NULL, encrypted_payload JSON NOT NULL, created_at DATETIME(6) NOT NULL, updated_at DATETIME(6) NOT NULL, vault_id CHAR(36) NOT NULL, folder_id CHAR(36) DEFAULT NULL, INDEX IDX_5CA2E8E558AC2DF8 (vault_id), INDEX IDX_5CA2E8E5162CB942 (folder_id), PRIMARY KEY (id)) DEFAULT CHARACTER SET utf8mb4');
        $this->addSql('CREATE TABLE user (id BIGINT AUTO_INCREMENT NOT NULL, email VARCHAR(255) NOT NULL, verifier_hash VARCHAR(255) NOT NULL, auth_kdf_salt VARCHAR(64) NOT NULL, auth_kdf_memory INT NOT NULL, auth_kdf_time INT NOT NULL, auth_kdf_threads INT NOT NULL, enc_kdf_salt VARCHAR(64) NOT NULL, enc_kdf_memory INT NOT NULL, enc_kdf_time INT NOT NULL, enc_kdf_threads INT NOT NULL, wrapped_vault_key JSON NOT NULL, created_at DATETIME(6) NOT NULL, updated_at DATETIME(6) NOT NULL, UNIQUE INDEX UNIQ_8D93D649E7927C74 (email), PRIMARY KEY (id)) DEFAULT CHARACTER SET utf8mb4');
        $this->addSql('CREATE TABLE vault (id CHAR(36) NOT NULL, encrypted_name JSON NOT NULL, created_at DATETIME(6) NOT NULL, updated_at DATETIME(6) NOT NULL, user_id BIGINT NOT NULL, INDEX IDX_FF304921A76ED395 (user_id), PRIMARY KEY (id)) DEFAULT CHARACTER SET utf8mb4');
        $this->addSql('ALTER TABLE folder ADD CONSTRAINT FK_ECA209CD58AC2DF8 FOREIGN KEY (vault_id) REFERENCES vault (id) ON DELETE CASCADE');
        $this->addSql('ALTER TABLE secret ADD CONSTRAINT FK_5CA2E8E558AC2DF8 FOREIGN KEY (vault_id) REFERENCES vault (id) ON DELETE CASCADE');
        $this->addSql('ALTER TABLE secret ADD CONSTRAINT FK_5CA2E8E5162CB942 FOREIGN KEY (folder_id) REFERENCES folder (id) ON DELETE SET NULL');
        $this->addSql('ALTER TABLE vault ADD CONSTRAINT FK_FF304921A76ED395 FOREIGN KEY (user_id) REFERENCES user (id) ON DELETE CASCADE');
    }

    public function down(Schema $schema): void
    {
        // this down() migration is auto-generated, please modify it to your needs
        $this->addSql('ALTER TABLE folder DROP FOREIGN KEY FK_ECA209CD58AC2DF8');
        $this->addSql('ALTER TABLE secret DROP FOREIGN KEY FK_5CA2E8E558AC2DF8');
        $this->addSql('ALTER TABLE secret DROP FOREIGN KEY FK_5CA2E8E5162CB942');
        $this->addSql('ALTER TABLE vault DROP FOREIGN KEY FK_FF304921A76ED395');
        $this->addSql('DROP TABLE folder');
        $this->addSql('DROP TABLE secret');
        $this->addSql('DROP TABLE user');
        $this->addSql('DROP TABLE vault');
    }
}
