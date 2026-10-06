<?php

namespace App\Dto;

use Symfony\Component\Validator\Constraints as Assert;

/**
 * Query de GET /api/audit (openapi AuditPageQuery): paginación simple
 * acotada; rangos fuera de tabla → 422 vía MapQueryString.
 */
final readonly class AuditPageQuery
{
    public function __construct(
        #[Assert\Range(min: 1)]
        public int $page = 1,
        #[Assert\Range(min: 1, max: 100)]
        public int $pageSize = 50,
    ) {
    }
}
