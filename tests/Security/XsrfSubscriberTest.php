<?php

namespace App\Tests\Security;

use App\Security\XsrfSubscriber;
use PHPUnit\Framework\TestCase;
use Symfony\Component\HttpFoundation\Cookie;
use Symfony\Component\HttpFoundation\Request;
use Symfony\Component\HttpFoundation\Response;
use Symfony\Component\HttpKernel\Event\RequestEvent;
use Symfony\Component\HttpKernel\Event\ResponseEvent;
use Symfony\Component\HttpKernel\Exception\HttpException;
use Symfony\Component\HttpKernel\HttpKernelInterface;

/**
 * CSRF de doble cookie: emisión de XSRF-TOKEN y validación X-XSRF-TOKEN.
 * Es un test unitario porque aún no existe ningún endpoint mutación fuera
 * de los exentos (Phase 5 añadirá los que permitan probarlo por HTTP).
 */
final class XsrfSubscriberTest extends TestCase
{
    private XsrfSubscriber $subscriber;

    protected function setUp(): void
    {
        $this->subscriber = new XsrfSubscriber();
    }

    public function testMutationWithoutTokenIsRejected(): void
    {
        $this->assertRejected(Request::create('/api/vaults', 'POST'));
    }

    public function testMutationWithMismatchedHeaderIsRejected(): void
    {
        $request = Request::create('/api/vaults', 'POST');
        $request->cookies->set(XsrfSubscriber::COOKIE, 'token-abc');
        $request->headers->set(XsrfSubscriber::HEADER, 'otro-token');

        $this->assertRejected($request);
    }

    private function assertRejected(Request $request): void
    {
        try {
            $this->subscriber->onKernelRequest($this->requestEvent($request));
        } catch (HttpException $e) {
            self::assertSame(403, $e->getStatusCode());

            return;
        }

        self::fail('Se esperaba una HttpException 403 por CSRF ausente o inválido');
    }

    public function testMutationWithMatchingCookieAndHeaderPasses(): void
    {
        $request = Request::create('/api/vaults', 'POST');
        $request->cookies->set(XsrfSubscriber::COOKIE, 'token-abc');
        $request->headers->set(XsrfSubscriber::HEADER, 'token-abc');

        $this->subscriber->onKernelRequest($this->requestEvent($request));

        $this->addToAssertionCount(1); // sin excepción = pass
    }

    public function testExemptAuthEndpointsSkipValidation(): void
    {
        foreach (['prelogin', 'register', 'login', 'logout'] as $endpoint) {
            $request = Request::create('/api/auth/'.$endpoint, 'POST');
            $this->subscriber->onKernelRequest($this->requestEvent($request));
        }

        $this->addToAssertionCount(1);
    }

    public function testSafeMethodsSkipValidation(): void
    {
        $this->subscriber->onKernelRequest($this->requestEvent(Request::create('/api/auth/session', 'GET')));

        $this->addToAssertionCount(1);
    }

    public function testResponseIssuesJsReadableCookieWhenMissing(): void
    {
        $response = new Response();
        $this->subscriber->onKernelResponse($this->responseEvent(Request::create('/api/auth/session'), $response));

        $cookies = $response->headers->getCookies();
        self::assertCount(1, $cookies);
        self::assertSame(XsrfSubscriber::COOKIE, $cookies[0]->getName());
        self::assertMatchesRegularExpression('/^[0-9a-f]{64}$/', (string) $cookies[0]->getValue());
        self::assertFalse($cookies[0]->isHttpOnly()); // legible por JavaScript
        self::assertSame(Cookie::SAMESITE_LAX, $cookies[0]->getSameSite());
    }

    public function testExistingCookieIsNotReissued(): void
    {
        $request = Request::create('/api/auth/session');
        $request->cookies->set(XsrfSubscriber::COOKIE, 'token-abc');

        $response = new Response();
        $this->subscriber->onKernelResponse($this->responseEvent($request, $response));

        self::assertCount(0, $response->headers->getCookies());
    }

    public function testLogoutRotatesTokenEvenIfCookiePresent(): void
    {
        $request = Request::create('/api/auth/logout');
        $request->cookies->set(XsrfSubscriber::COOKIE, 'token-abc');

        $response = new Response();
        $this->subscriber->onKernelResponse($this->responseEvent($request, $response));

        $cookies = $response->headers->getCookies();
        self::assertCount(1, $cookies);
        self::assertNotSame('token-abc', $cookies[0]->getValue());
    }

    private function requestEvent(Request $request): RequestEvent
    {
        return new RequestEvent($this->kernelStub(), $request, HttpKernelInterface::MAIN_REQUEST);
    }

    private function responseEvent(Request $request, Response $response): ResponseEvent
    {
        return new ResponseEvent($this->kernelStub(), $request, HttpKernelInterface::MAIN_REQUEST, $response);
    }

    private function kernelStub(): HttpKernelInterface
    {
        return new class implements HttpKernelInterface {
            public function handle(Request $request, int $type = self::MAIN_REQUEST, bool $catch = true): Response
            {
                return new Response();
            }
        };
    }
}
