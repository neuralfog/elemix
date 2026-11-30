# Hydris.Dev

Development-only live reload for Hydris. Reference it in Debug builds only:

```xml
<PackageReference Include="Hydris.Dev" Version="1.0.0" Condition="'$(Configuration)' == 'Debug'" />
```

Every rendered page gets a small script that keeps one request open to `/_hydris/dev/poll`. The server watches `Views/`, runs the view build on a change, loads the new views and answers the request, and the page reloads. A failed build keeps the current views. When the server restarts, the page reloads once it is back.

Two environment variables change what is watched and built:

- `HYDRIS_DEV_WATCH` - space-separated directories, default `Views`
- `HYDRIS_DEV_BUILD` - the build command, default `dotnet hydris-build .`

## Release safety

- the reference is conditional on Debug, so a Release build never sees the package
- the source generator wires it in only when the `Hydris.Dev.DevServer` type is present, so app code has no switch to forget
- the package's build targets fail any non-Debug build or publish that references it
- it throws at startup inside a native AOT binary or an optimized build
