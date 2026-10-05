<?php

namespace App\Tests\Controller;

use Symfony\Bundle\FrameworkBundle\Test\WebTestCase;

/**
 * Test de la API mínima de Phase 1: una petición HTTP real,
 * como la haría un caller (AGENTS.md — Testing).
 */
final class HealthTest extends WebTestCase
{
    public function testHealthEndpointReturnsOkJson(): void
    {
        $client = static::createClient();
        $client->request('GET', '/api/health');

        self::assertResponseIsSuccessful();
        self::assertResponseHeaderSame('Content-Type', 'application/json');

        $payload = json_decode(
            (string) $client->getResponse()->getContent(),
            true,
            flags: \JSON_THROW_ON_ERROR,
        );

        self::assertSame('ok', $payload['status']);
        self::assertSame('Secrets Manager', $payload['service']);
        self::assertSame('test', $payload['environment']);
        self::assertArrayHasKey('time', $payload);
    }

    public function testHealthEndpointRejectsPost(): void
    {
        $client = static::createClient();
        $client->request('POST', '/api/health');

        self::assertResponseStatusCodeSame(405);
    }
}
