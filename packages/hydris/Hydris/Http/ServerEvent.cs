namespace Hydris.Http;

public readonly record struct ServerEvent<T>(T Data, string? Name = null, string? Id = null, TimeSpan? Retry = null)
    where T : IViewData;

public static class ServerEvent {
    public static ServerEvent<T> Of<T>(T data, string? name = null, string? id = null, TimeSpan? retry = null)
        where T : IViewData {
        EventStream.Validate(name, id);
        return new(data, name, id, retry);
    }
}
