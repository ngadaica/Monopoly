using System.Collections.Concurrent;
using System.Security.Cryptography;
using System.Text.Json;

namespace CaroXO.Models;

public sealed record RoomMember(string Id, string Code, string Game, int Seat, int Capacity);
public sealed record RoomMove(int Seat, string Type, JsonElement Data, int Die, int SecondDie, int Card);
public sealed record RoomSticker(int Revision, int Seat, string StickerId);
public sealed record RoomUpdate(int Players, int Revision, RoomMove[] Moves, int StickerRevision, RoomSticker[] Stickers);

public sealed class GameRooms
{
    private const string Alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
    private readonly ConcurrentDictionary<string, GameRoom> _rooms = new();
    private readonly object _creationLock = new();

    public RoomMember? Create(string game, int count)
    {
        lock (_creationLock)
        {
            foreach (var entry in _rooms)
            {
                if (entry.Value.IsExpired()) _rooms.TryRemove(entry.Key, out _);
            }

            if (_rooms.Count >= 300) return null;
            string code;
            do
            {
                code = new string(Enumerable.Range(0, 6).Select(_ => Alphabet[RandomNumberGenerator.GetInt32(Alphabet.Length)]).ToArray());
            } while (_rooms.ContainsKey(code));

            var room = new GameRoom(code, game, count);
            var owner = room.Join()!;
            _rooms[code] = room;
            return owner;
        }
    }

    public GameRoom? Find(string? code)
    {
        if (code is null || code.Length != 6) return null;
        return _rooms.TryGetValue(code.ToUpperInvariant(), out var room) && !room.IsExpired() ? room : null;
    }
}

public sealed class GameRoom
{
    private const int MaxMoves = 20000;
    private const int CardSeedLimit = 1 << 24;
    private const int StickerHistoryLimit = 16;
    private static readonly TimeSpan StickerCooldown = TimeSpan.FromMilliseconds(1200);
    private static readonly HashSet<string> StickerIds = new(StringComparer.Ordinal)
    {
        "rich", "rent", "ouch", "bravo", "thinking", "luck", "jail", "wait"
    };
    private readonly object _gate = new();
    private readonly string _code;
    private readonly string _game;
    private readonly int _capacity;
    private readonly List<string> _members = new();
    private readonly List<RoomMove> _moves = new();
    private readonly Queue<RoomSticker> _stickers = new();
    private readonly DateTimeOffset[] _lastStickerAt;
    private int _stickerRevision;
    private TaskCompletionSource<bool> _changed = NewSignal();
    private DateTimeOffset _lastActivity = DateTimeOffset.UtcNow;

    private static TaskCompletionSource<bool> NewSignal() => new(TaskCreationOptions.RunContinuationsAsynchronously);

    public GameRoom(string code, string game, int capacity)
    {
        _code = code;
        _game = game;
        _capacity = capacity;
        _lastStickerAt = new DateTimeOffset[capacity];
    }

    public string Game => _game;

    public bool IsExpired()
    {
        lock (_gate) return DateTimeOffset.UtcNow - _lastActivity > TimeSpan.FromHours(8);
    }

    private void NotifyChange()
    {
        var previous = _changed;
        _changed = NewSignal();
        previous.TrySetResult(true);
    }

    public RoomMember? Join()
    {
        lock (_gate)
        {
            if (_members.Count >= _capacity) return null;
            var id = Convert.ToHexString(RandomNumberGenerator.GetBytes(24));
            var member = new RoomMember(id, _code, _game, _members.Count, _capacity);
            _members.Add(id);
            _lastActivity = DateTimeOffset.UtcNow;
            NotifyChange();
            return member;
        }
    }

    public int Submit(string? id, int revision, string type, JsonElement data)
    {
        lock (_gate)
        {
            var seat = id is null ? -1 : _members.IndexOf(id);
            if (seat < 0) return 403;
            if (_members.Count < _capacity || revision != _moves.Count) return 409;
            if (type == "restart" && seat != 0) return 403;
            if (_moves.Count >= MaxMoves) return 422;
            if (!AcceptsMove(type, data)) return 400;

            var isRoll = type == "roll";
            _moves.Add(new RoomMove(
                seat, type, data,
                isRoll ? RandomNumberGenerator.GetInt32(1, 7) : 0,
                isRoll ? RandomNumberGenerator.GetInt32(1, 7) : 0,
                _game == "ty-phu" && isRoll ? RandomNumberGenerator.GetInt32(CardSeedLimit) : 0));
            _lastActivity = DateTimeOffset.UtcNow;
            NotifyChange();
            return 204;
        }
    }

    public int SubmitSticker(string? id, string stickerId)
    {
        if (_game != "ty-phu" || !StickerIds.Contains(stickerId)) return 400;
        lock (_gate)
        {
            var seat = id is null ? -1 : _members.IndexOf(id);
            if (seat < 0) return 403;
            if (_members.Count < 2) return 409;

            var now = DateTimeOffset.UtcNow;
            if (now - _lastStickerAt[seat] < StickerCooldown) return 429;

            _lastStickerAt[seat] = now;
            _stickers.Enqueue(new RoomSticker(++_stickerRevision, seat, stickerId));
            if (_stickers.Count > StickerHistoryLimit) _stickers.Dequeue();
            NotifyChange();
            return 204;
        }
    }

    private bool AcceptsMove(string type, JsonElement data)
    {
        if (type == "restart") return true;
        return _game switch
        {
            "caro" => type == "mark" && InRange(data, "value", 0, 224),
            "ca-ngua" => type == "roll" || type == "horse" && InRange(data, "value", 0, 3),
            "ty-phu" => type switch
            {
                "roll" or "buy" or "auction" or "settle" or "bankrupt" => true,
                "trade-answer" or "jail" => InRange(data, "value", 0, 1),
                "bid" => InRange(data, "value", 0, int.MaxValue),
                "manage" => InRange(data, "index", 0, 31) && data.TryGetProperty("value", out var operation) &&
                    operation.ValueKind == JsonValueKind.String && operation.GetString() is "build" or "sell" or "mortgage" or "redeem",
                "trade-offer" => InRange(data, "partner", 0, _capacity - 1) &&
                    InRange(data, "cash", 0, int.MaxValue) && InRange(data, "receiveCash", 0, int.MaxValue) &&
                    InRange(data, "lot", -1, 31) && InRange(data, "receiveLot", -1, 31),
                _ => false
            },
            _ => false
        };
    }

    private static bool InRange(JsonElement data, string property, int min, int max) =>
        data.TryGetProperty(property, out var value) && value.ValueKind == JsonValueKind.Number &&
        value.TryGetInt32(out var number) && number >= min && number <= max;

    public async Task<RoomUpdate?> ReadAsync(string? id, int revision, int players, int? stickerRevision, CancellationToken cancellation)
    {
        Task signal;
        lock (_gate)
        {
            if (id is null || !_members.Contains(id)) return null;
            if (revision != _moves.Count || players != _members.Count ||
                (stickerRevision.HasValue && stickerRevision.Value != _stickerRevision))
                return Update(revision, stickerRevision);
            signal = _changed.Task;
        }

        try
        {
            await signal.WaitAsync(TimeSpan.FromSeconds(20), cancellation);
        }
        catch (TimeoutException)
        {
            // Return a heartbeat so clients can reconnect through idle proxies.
        }
        lock (_gate) return Update(revision, stickerRevision);
    }

    private RoomUpdate Update(int revision, int? stickerRevision)
    {
        var offset = Math.Clamp(revision, 0, _moves.Count);
        var stickers = stickerRevision.HasValue
            ? _stickers.Where(sticker => sticker.Revision > stickerRevision.Value).ToArray()
            : Array.Empty<RoomSticker>();
        return new RoomUpdate(_members.Count, _moves.Count, _moves.Skip(offset).ToArray(), _stickerRevision, stickers);
    }
}

