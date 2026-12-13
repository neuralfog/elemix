using Hydris.Container;
using Hydris.Contracts;
using Hydris.Http;
using Hydris.Middleware;
using Hydris.Routing;

namespace Hydris.Tests;

[Contract]
internal sealed partial record GenEcho(string Value, int Number);

internal enum Shade {
    Light,
    Dark,
}

[Contract]
internal sealed partial record StrictReq(string Name);

[Contract]
internal sealed partial record Painted(string Shade, bool On, string Id);

[Contract]
internal sealed partial record FormReq(
    [Hydris.Validation.Filled] string Name,
    int Age,
    bool Agree,
    string? Note);

[Handler]
internal sealed class GenBind {
    [Get("/gen-bind/user/:id")]
    [Action]
    public Reply GetUser(string id) => Reply.Action<GenEcho>(new(id, 0));

    [Get("/gen-bind/search")]
    [Action]
    public Reply Search(string? q, int page) => Reply.Action<GenEcho>(new(q ?? "none", page));

    [Post("/gen-bind/make")]
    [Action]
    public Reply Make() =>
        Reply.Action<GenEcho>(new("made", 1)).Status(201).Header("X-Made", "yes");

    [Post("/gen-bind/strict")]
    [Action]
    public Reply Strict(StrictReq input) => Reply.Action<GenEcho>(new(input.Name, 1));

    [Post("/gen-bind/endpoint")]
    public Reply Endpoint(StrictReq input) => Reply.Json(new GenEcho(input.Name, 7));

    [Post("/gen-bind/form")]
    public Reply Form(FormReq input) => Reply.Json(new GenEcho($"{input.Name}|{input.Agree}|{input.Note ?? "none"}", input.Age));

    [Post("/gen-bind/form-errors")]
    public Reply FormErrors(FormReq input, ContractValidation errors) =>
        Reply.Json(new GenEcho(errors.Failed ? $"failed:{errors.For("name")}" : $"ok:{input.Name}", errors.All.Count));

    [Get("/gen-bind/paint")]
    [Action]
    public Reply Paint(Shade shade, bool on, Guid id) =>
        Reply.Action<Painted>(new(shade.ToString(), on, id.ToString()));
}

[Middleware]
internal sealed class GenMw : IMiddleware {
    public Task<Reply> Handle(Next next) => next();
}

[Singleton]
internal sealed class GenLogger {
    public string Tag => "log";
}

[Singleton]
internal sealed class GenDb(GenLogger logger) {
    public GenLogger Logger { get; } = logger;
}

[Scoped]
internal sealed class GenRepo(GenDb db) {
    public GenDb Db { get; } = db;
}

[Transient]
internal sealed class GenJob {
    public int Id { get; } = 1;
}

[Handler]
internal sealed class GenHandler(GenDb db) {
    public GenDb Db { get; } = db;
}

[Handler]
internal sealed class GenController(GenDb db) {
    public GenDb Db { get; } = db;

    [Get("/gen")]
    [Middleware<GenMw>]
    public Reply Index() => Reply.Text("gen");

    [Get("/gen/api")]
    [Json]
    public Reply Api() => Reply.Text("api");

    [Get("/gen/param/:slug")]
    public Reply Param(string slug) => Reply.Text(slug);

    [Get("/gen/param-json/:slug")]
    [Json]
    public Reply ParamJson(string slug) => Reply.Text(slug);
}
