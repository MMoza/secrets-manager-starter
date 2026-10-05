<?php

namespace App\Enum;

/**
 * Tipo de secreto — MODEL.md decisión D4: VARCHAR(32) + backed enum
 * de PHP, nunca ENUM de MySQL (incómodo de alterar en migraciones).
 */
enum SecretType: string
{
    case Password = 'password';
    case ApiKey = 'api_key';
    case Credential = 'credential';
    case SecureNote = 'secure_note';
    case EnvVar = 'env_var';
}
