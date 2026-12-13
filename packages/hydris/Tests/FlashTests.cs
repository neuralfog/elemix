using System.Text;
using Hydris.Container;
using Hydris.Contracts;
using Hydris.Core;
using Hydris.Http;
using Hydris.Renderer;
using Hydris.Routing;
using Microsoft.AspNetCore.Http;

namespace Hydris.Tests;

[Collection("CookieSecret")]
public sealed class FlashTests : IDisposable {
    private sealed class CapturingRenderer : IRenderer {
        public string? Data;

        public byte[] Render(string key, byte[] bytecode, string? data) {
            Data = data;
            return "<html><body>ok</body></html>"u8.ToArray();
        }
    }

    private static readonly string SsrRoot = Path.Combine(AppContext.BaseDirectory, "ssr");
    private readonly List<string> Written = [];

    public FlashTests() => CookieAuthority.Secret("flash-secret");

    public void Dispose() {
        foreach (var path in Written) {
            if (File.Exists(path))
                File.Delete(path);
        }
    }

    private static (Request Request, DiContainer Scope) Scope(Method method = Method.Get, string? cookie = null, string? form = null) {
        var container = new DiContainer();
        new CoreServiceProvider().Register(container);
        var headers = new HeaderDictionary();
        if (cookie is not null)
            headers["Cookie"] = cookie;
        if (form is not null)
            headers["Content-Type"] = Request.FormContentType;
        var request = new Request(method, "/", new Dictionary<string, string>(), headers) { Protocol = "https" };
        if (form is not null)
            request.BodyStream = new MemoryStream(Encoding.UTF8.GetBytes(form));
        return (request, CoreServiceProvider.RequestScope(container, request));
    }

    private static string FlashCookie(Reply reply) {
        var header = Assert.Single(reply.CookieHeaders, h => h.StartsWith("hydris_flash=", StringComparison.Ordinal));
        return header[..header.IndexOf(';')];
    }

    private static Flash Decoded(Reply reply) {
        var cookie = FlashCookie(reply);
        var signed = cookie["hydris_flash=".Length..];
        return Flash.Decode(signed[..signed.LastIndexOf('.')])!;
    }

    [Fact]
    public void RedirectWithErrorsWritesSignedFlashCookie() {
        var errors = new ContractValidation();
        errors.Add("email", "required", "The email field is required.");
        var (request, scope) = Scope(Method.Post);

        var reply = Reply.Redirect("/signup").WithErrors(errors).WithError("email", "second", "other");
        reply.Materialize(request, scope);

        Assert.Contains("HttpOnly", reply.CookieHeaders[0]);
        var flash = Decoded(reply);
        Assert.Equal("The email field is required.", flash.Errors["default"]["email"]);
        Assert.Equal("second", flash.Errors["other"]["email"]);
    }

    [Fact]
    public void FirstErrorForAFieldWins() {
        var (request, scope) = Scope(Method.Post);
        var reply = Reply.Redirect("/").WithError("email", "first").WithError("email", "second");
        reply.Materialize(request, scope);
        Assert.Equal("first", Decoded(reply).Errors["default"]["email"]);
    }

    [Fact]
    public void DescribeTurnsErrorsIntoOwnMessages() {
        var errors = new ContractValidation();
        errors.Add("email", "required", "raw");
        var (request, scope) = Scope(Method.Post);
        var reply = Reply.Redirect("/").WithErrors(errors, error => $"{error.Field}:{error.Code}", "login");
        reply.Materialize(request, scope);
        Assert.Equal("email:required", Decoded(reply).Errors["login"]["email"]);
    }

    [Fact]
    public async Task WithInputKeepsFormValuesButNeverPasswordsOrToken() {
        var (request, scope) = Scope(Method.Post, form: $"email=a%40b.c&password=secret&newPassword=x&confirm=y&{Csrf.FieldName}=t&name=Ada");
        await request.ReadFormAsync();

        var reply = Reply.Redirect("/").WithInput("confirm");
        reply.Materialize(request, scope);

        var old = Decoded(reply).Old;
        Assert.Equal("a@b.c", old["email"]);
        Assert.Equal("Ada", old["name"]);
        Assert.DoesNotContain("password", old.Keys);
        Assert.DoesNotContain("newPassword", old.Keys);
        Assert.DoesNotContain("confirm", old.Keys);
        Assert.DoesNotContain(Csrf.FieldName, old.Keys);
    }

    [Fact]
    public void ViewReadsFlashIntoContextAndClearsIt() {
        var (post, postScope) = Scope(Method.Post);
        var redirect = Reply.Redirect("/signup").WithError("email", "Enter an email").WithOld("email", "nope");
        redirect.Materialize(post, postScope);

        Directory.CreateDirectory(SsrRoot);
        var bundle = Path.Combine(SsrRoot, "flash_view.ebc");
        File.WriteAllBytes(bundle, [1, 2, 3]);
        Written.Add(bundle);
        var renderer = new CapturingRenderer();
        Views.UseRenderer(renderer);

        var (get, getScope) = Scope(cookie: FlashCookie(redirect));
        var view = Reply.View("flash_view");
        view.Materialize(get, getScope);

        Assert.Contains("\"errors\":{\"default\":{\"email\":\"Enter an email\"}}", renderer.Data);
        Assert.Contains("\"old\":{\"email\":\"nope\"}", renderer.Data);
        Assert.Contains(view.CookieHeaders, h => h.StartsWith("hydris_flash=;", StringComparison.Ordinal) && h.Contains("Max-Age=0"));
    }

    [Fact]
    public void TamperedFlashIsIgnored() {
        Directory.CreateDirectory(SsrRoot);
        var bundle = Path.Combine(SsrRoot, "flash_tampered.ebc");
        File.WriteAllBytes(bundle, [1, 2, 3]);
        Written.Add(bundle);
        var renderer = new CapturingRenderer();
        Views.UseRenderer(renderer);

        var (get, scope) = Scope(cookie: "hydris_flash=eyJlcnJvcnMiOnt9fQ.forged");
        Reply.View("flash_tampered").Materialize(get, scope);

        Assert.DoesNotContain("\"errors\"", renderer.Data);
    }
}
