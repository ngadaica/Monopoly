using System.Security.Cryptography;
using System.Text.Json;
using Jint;

namespace CaroXO.Models;

internal sealed class CityTable
{
    private static readonly string[] ModuleNames = { "city.js", "city-cards.js", "city-roguelite.js", "city-core-rules.js" };
    private static readonly Lazy<string[]> Modules = new(() => ModuleNames.Select(name =>
    {
        using var source = typeof(CityTable).Assembly.GetManifestResourceStream(name)!;
        using var reader = new StreamReader(source);
        return reader.ReadToEnd().Replace("from './", "from '", StringComparison.Ordinal);
    }).ToArray());

    private readonly Engine _engine = new(options => options.TimeoutInterval(TimeSpan.FromSeconds(1)));
    private readonly int _capacity;
    private readonly bool _roguelite;
    private readonly JsonElement?[] _views;
    private JsonElement _state;

    public CityTable(int capacity, bool roguelite)
    {
        _capacity = capacity;
        _roguelite = roguelite;
        _views = new JsonElement?[capacity];
        for (var index = 0; index < ModuleNames.Length; index++)
            _engine.Modules.Add(ModuleNames[index], Modules.Value[index]);
        _engine.SetValue("cityBridge", _engine.Modules.Import("city.js").Get("cityRoomBridge"));
        Restart();
    }

    public long? NextClockChange()
    {
        var deadline = NextDeadline();
        var possession = NextPossession();
        return deadline is long due && possession is long action ? Math.Min(due, action) : deadline ?? possession;
    }

    private bool IsPaused => _roguelite && _state.GetProperty("run").TryGetProperty("pausedAt", out _);

    private long? NextPossession() =>
        _roguelite && !IsPaused && _state.GetProperty("run").TryGetProperty("possessionAt", out var at) ? at.GetInt64() : null;

    private long? NextDeadline()
    {
        if (!_roguelite || IsPaused || _state.GetProperty("phase").GetString() == "over") return null;
        var run = _state.GetProperty("run");
        var draft = run.GetProperty("draft");
        if (draft.ValueKind == JsonValueKind.Object) return null;
        var deadline = run.GetProperty("deadline");
        if (deadline.ValueKind == JsonValueKind.Null) return null;
        var minutes = run.GetProperty("stage").GetInt32() switch { 0 => 25, 1 => 15, 2 => 5, _ => 0 };
        var nextStage = deadline.GetInt64() - minutes * 60_000L;
        var nextDraft = run.GetProperty("nextDraftAt");
        return nextDraft.ValueKind == JsonValueKind.Number ? Math.Min(nextStage, nextDraft.GetInt64()) : nextStage;
    }

    public void Restart() => Update(Read("new", null, new
    {
        count = _capacity, roguelite = _roguelite, seed = RandomNumberGenerator.GetInt32(1, int.MaxValue)
    })!.Value);

    public bool Play(string type, JsonElement data, int seat, long now)
    {
        var dice = type is "roll" or "skill" or "evolution"
            ? new[] { RandomNumberGenerator.GetInt32(1, 7), RandomNumberGenerator.GetInt32(1, 7), RandomNumberGenerator.GetInt32(1, 7) }
            : Array.Empty<int>();
        var next = Read("play", _state, new { type, data, seat, now, roll = new { dice } });
        if (next is null) return false;
        Update(next.Value);
        return true;
    }

    public bool Tick(long now, out bool hasMove)
    {
        hasMove = false;
        var changed = false;
        if (NextDeadline() is long deadline && deadline <= now && Read("clock", _state, new { now }) is JsonElement clock)
        {
            Update(clock);
            changed = true;
        }
        if (NextPossession() is long possession && possession <= now && Read("possess", _state, new { now }) is JsonElement move)
        {
            Update(move);
            hasMove = true;
        }
        return changed || hasMove;
    }

    public JsonElement? View(int seat) => _views[seat] ??= Read("view", _state, new { seat });

    private void Update(JsonElement state)
    {
        _state = state;
        Array.Clear(_views);
    }

    private JsonElement? Read(string operation, JsonElement? state, object payload)
    {
        var raw = _engine.Invoke("cityBridge", operation, JsonSerializer.Serialize(new object?[] { state, payload })).AsString();
        return raw.Length == 0 ? null : JsonSerializer.Deserialize<JsonElement>(raw);
    }
}
