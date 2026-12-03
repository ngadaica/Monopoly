using System.Collections.Concurrent;
using System.Security.Cryptography;
using System.Text.Json;
using System.Text.Json.Serialization;

namespace CaroXO.Models;

public sealed record RoomMember(string Id, string Code, string Game, int Seat, int Capacity,
    [property: JsonIgnore(Condition = JsonIgnoreCondition.WhenWritingNull)] string? PoolVariant = null);
public sealed record RoomMove(int Seat, string Type, JsonElement Data, int Die, int SecondDie, int Card,
    [property: JsonIgnore(Condition = JsonIgnoreCondition.WhenWritingNull)] long? At);
public sealed record RoomSticker(int Revision, int Seat, string StickerId);
public sealed record ChessClockSnapshot(long? StartedAt, long ServerTime);
public sealed record CitySnapshot(
    [property: JsonIgnore(Condition = JsonIgnoreCondition.WhenWritingNull)] JsonElement? State,
    long ServerTime, bool HasMove, int MatchRevision);
public sealed record RoomUpdate(int Players, int Revision, RoomMove[] Moves, int StickerRevision, RoomSticker[] Stickers,
    [property: JsonIgnore(Condition = JsonIgnoreCondition.WhenWritingNull)] ChessClockSnapshot? ChessClock,
    [property: JsonIgnore(Condition = JsonIgnoreCondition.WhenWritingNull)] JsonElement? CardView,
    [property: JsonIgnore(Condition = JsonIgnoreCondition.WhenWritingNull)] JsonElement? PoolState,
    [property: JsonIgnore(Condition = JsonIgnoreCondition.WhenWritingNull)] CitySnapshot? City);

public sealed class GameRooms
{
    private const string Alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
    private readonly ConcurrentDictionary<string, GameRoom> _rooms = new();
    private readonly object _creationLock = new();

    public RoomMember? Create(string game, int count, string? poolVariant = null)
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

            var room = new GameRoom(code, game, count, poolVariant);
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
    private const int StickerHistoryLimit = 16;
    private static readonly TimeSpan StickerCooldown = TimeSpan.FromMilliseconds(1200);
    private static readonly HashSet<string> CommonStickerIds = new(StringComparer.Ordinal)
    {
        "almost", "bold", "comeback", "all-planned", "bravo", "thinking", "luck", "wait"
    };
    private readonly object _gate = new();
    private readonly string _code;
    private readonly string _game;
    private readonly int _capacity;
    private readonly List<string> _members = new();
    private readonly List<RoomMove> _moves = new();
    private readonly Queue<RoomSticker> _stickers = new();
    private readonly DateTimeOffset[] _lastStickerAt;
    private CardTable? _cards;
    private int _cardRevision;
    private PoolTable? _pool;
    private CityTable? _city;
    private int _cityRevision;
    private int _cityMatchRevision;
    private bool _cityHasMove;
    private int _poolRevision;
    private RoomMove? _lastPoolMove;
    private int _stickerRevision;
    private long? _chessStartedAt;
    private TaskCompletionSource<bool> _changed = NewSignal();
    private DateTimeOffset _lastActivity = DateTimeOffset.UtcNow;

    private static TaskCompletionSource<bool> NewSignal() => new(TaskCreationOptions.RunContinuationsAsynchronously);
    private bool IsCity => _game is "ty-phu" or "ty-phu-roguelite";
    private int Revision => IsCity ? _cityRevision : _game == "bi-a" ? _poolRevision : _cards is null ? _moves.Count : _cardRevision;

    public GameRoom(string code, string game, int capacity, string? poolVariant = null)
    {
        _code = code;
        _game = game;
        _capacity = capacity;
        PoolVariant = game == "bi-a" ? poolVariant ?? "eight" : null;
        _lastStickerAt = new DateTimeOffset[capacity];
    }

    public string Game => _game;
    public string? PoolVariant { get; }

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
            var member = new RoomMember(id, _code, _game, _members.Count, _capacity, PoolVariant);
            if (CardTable.MaximumSeats(_game) > 0 && _members.Count == _capacity - 1)
            {
                var cards = new CardTable(_game, _capacity);
                cards.Deal();
                _cards = cards;
            }
            if (PoolVariant is not null && _members.Count == _capacity - 1) _pool = new PoolTable(PoolVariant);
            if (IsCity && _members.Count == _capacity - 1) _city = new CityTable(_capacity, _game == "ty-phu-roguelite");
            _members.Add(id);
            _lastActivity = DateTimeOffset.UtcNow;
            if (_game == "co-vua" && _members.Count == _capacity) _chessStartedAt = _lastActivity.ToUnixTimeMilliseconds();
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
            var now = DateTimeOffset.UtcNow;
            TickCity(now);
            // Seats can answer the same draft concurrently. CityTable validates the draft and offer IDs.
            var coreAction = _game == "ty-phu-roguelite" && type is ("upgrade" or "refresh");
            if (_members.Count < _capacity || revision < 0 || revision > Revision || (revision != Revision && !coreAction)) return 409;
            if (type == "restart" && seat != 0) return 403;
            if (Revision >= MaxMoves) return 422;
            if (_city is not null)
            {
                var pauseAction = type is "city-pause" or "city-resume";
                if (pauseAction && seat != 0) return 403;
                if (pauseAction && data.EnumerateObject().Any()) return 400;
                if (type == "restart") _city.Restart();
                else if (!_city.Play(type, data, seat, now.ToUnixTimeMilliseconds())) return 400;
                _cityRevision++;
                _cityHasMove = type != "restart" && !pauseAction;
                if (type == "restart") _cityMatchRevision = _cityRevision;
                _lastActivity = now;
                NotifyChange();
                return 204;
            }
            if (_pool is not null)
            {
                if (!_pool.Play(type, data, seat)) return 400;
                _poolRevision++;
                _lastPoolMove = new RoomMove(seat, type, data, 0, 0, 0, null);
                _lastActivity = DateTimeOffset.UtcNow;
                NotifyChange();
                return 204;
            }
            if (_cards is not null)
            {
                if (type == "restart") _cards.Deal();
                else if (!_cards.Play(type, data, seat)) return 400;
                _cardRevision++;
                _lastActivity = DateTimeOffset.UtcNow;
                NotifyChange();
                return 204;
            }
            if (!AcceptsMove(type, data)) return 400;

            var isRoll = type == "roll";
            _lastActivity = DateTimeOffset.UtcNow;
            _moves.Add(new RoomMove(
                seat, type, data,
                isRoll ? RandomNumberGenerator.GetInt32(1, 7) : 0,
                isRoll ? RandomNumberGenerator.GetInt32(1, 7) : 0,
                0,
                _game == "co-vua" ? _lastActivity.ToUnixTimeMilliseconds() : null));
            NotifyChange();
            return 204;
        }
    }

    public int SubmitSticker(string? id, string stickerId)
    {
        if (!CommonStickerIds.Contains(stickerId) && !AcceptsGameSticker(stickerId)) return 400;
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

    private bool AcceptsGameSticker(string stickerId) => _game switch
    {
        "caro" => stickerId is "caro-block" or "caro-four",
        "ca-ngua" => stickerId is "horse-kick" or "horse-six",
        "ty-phu" or "ty-phu-roguelite" => stickerId is "rich" or "rent" or "ouch" or "jail",
        "co-vua" => stickerId is "chess-check" or "chess-queen",
        "co-tuong" => stickerId is "xiangqi-cannon" or "xiangqi-check",
        "tien-len-nam" or "tien-len-bac" => stickerId is "card-block" or "card-last",
        "tan" => stickerId is "tan-trump" or "tan-pickup",
        "phom" => stickerId is "phom-mom" or "phom-eat",
        _ => false
    };

    private bool AcceptsMove(string type, JsonElement data)
    {
        if (type == "restart") return true;
        return _game switch
        {
            "caro" => type == "mark" && InRange(data, "value", 0, 224),
            "ca-ngua" => type == "roll" || type == "horse" && InRange(data, "value", 0, 3),
            "co-vua" or "co-tuong" => type switch
            {
                "duel-move" => BoardMove(data, _game == "co-vua"),
                "duel-claim" => _game == "co-vua" && (!data.EnumerateObject().Any() || BoardMove(data, true)),
                "duel-offer" or "duel-resign" => !data.EnumerateObject().Any(),
                "duel-answer" => InRange(data, "value", 0, 1),
                "chess-pause" or "chess-resume" => _game == "co-vua" && !data.EnumerateObject().Any(),
                "chess-pause-answer" => _game == "co-vua" && InRange(data, "value", 0, 1),
                _ => false
            },
            _ => false
        };
    }

    private static bool BoardMove(JsonElement data, bool chess)
    {
        var last = chess ? 63 : 89;
        return InRange(data, "from", 0, last) && InRange(data, "to", 0, last) &&
            data.GetProperty("from").GetInt32() != data.GetProperty("to").GetInt32() &&
            (!data.TryGetProperty("promotion", out var promotion) ||
                chess && promotion.ValueKind == JsonValueKind.String && promotion.GetString() is "q" or "r" or "b" or "n");
    }

    private static bool InRange(JsonElement data, string property, int min, int max) =>
        data.TryGetProperty(property, out var value) && value.ValueKind == JsonValueKind.Number &&
        value.TryGetInt32(out var number) && number >= min && number <= max;

    private void TickCity(DateTimeOffset now)
    {
        if (_city?.Tick(now.ToUnixTimeMilliseconds(), out var hasMove) != true) return;
        _cityRevision++;
        _cityHasMove = hasMove;
        NotifyChange();
    }

    public async Task<RoomUpdate?> ReadAsync(string? id, int revision, int players, int? stickerRevision, long? chessWakeAt,
        CancellationToken cancellation)
    {
        const int heartbeat = 20_000;
        long waitMs = heartbeat;
        Task signal;
        int seat;
        lock (_gate)
        {
            seat = id is null ? -1 : _members.IndexOf(id);
            if (seat < 0) return null;
            var now = DateTimeOffset.UtcNow.ToUnixTimeMilliseconds();
            TickCity(DateTimeOffset.FromUnixTimeMilliseconds(now));
            if (revision != Revision || players != _members.Count ||
                (stickerRevision.HasValue && stickerRevision.Value != _stickerRevision))
                return Update(revision, players, stickerRevision, seat);
            if (_game == "co-vua" && chessWakeAt is long wakeAt)
            {
                if (wakeAt <= now) return Update(revision, players, stickerRevision, seat);
                waitMs = Math.Min(heartbeat, wakeAt - now);
            }
            if (_city?.NextClockChange() is long cityWakeAt)
                waitMs = Math.Min(waitMs, Math.Max(1, cityWakeAt - now));
            signal = _changed.Task;
        }

        try
        {
            await signal.WaitAsync(TimeSpan.FromMilliseconds(waitMs), cancellation);
        }
        catch (TimeoutException)
        {
            // Return a heartbeat or verify the chess deadline against the latest revision.
        }
        lock (_gate)
        {
            TickCity(DateTimeOffset.UtcNow);
            return Update(revision, players, stickerRevision, seat);
        }
    }

    private RoomUpdate Update(int revision, int players, int? stickerRevision, int seat)
    {
        var offset = Math.Clamp(revision, 0, _moves.Count);
        var stickers = stickerRevision.HasValue
            ? _stickers.Where(sticker => sticker.Revision > stickerRevision.Value).ToArray()
            : Array.Empty<RoomSticker>();
        var clock = _game == "co-vua" ? new ChessClockSnapshot(_chessStartedAt, DateTimeOffset.UtcNow.ToUnixTimeMilliseconds()) : null;
        var moves = _lastPoolMove is { } move && revision == _poolRevision - 1 ? new[] { move } : _moves.Skip(offset).ToArray();
        var city = _city is not null
            ? new CitySnapshot(revision != _cityRevision || players != _members.Count ? _city.View(seat) : null,
                DateTimeOffset.UtcNow.ToUnixTimeMilliseconds(), _cityHasMove && revision == _cityRevision - 1, _cityMatchRevision)
            : null;
        return new RoomUpdate(_members.Count, Revision, moves, _stickerRevision, stickers, clock, _cards?.View(seat), _pool?.State, city);
    }
}

