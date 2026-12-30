import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type FormEvent,
  type ReactNode,
  type RefObject,
} from "react";
import logo from "../deepfocus-logo.svg";
import { hubGateWait, hubSignIn } from "../lib/hub/functions";
import type { LockScene } from "./lock";
import { loadLogo, morph } from "./morph";
import { INTRO_MS, startScare } from "./skull";

/** A logó betűi az eredeti fájlban: [bal szél, szélesség], a fájl saját egységében. */
const LETTERS = [
  [0, 91.7],
  [110.1, 78.2],
  [205.3, 87],
  [309.2, 89.6],
  [415.7, 77.5],
  [508.8, 93.5],
  [616.4, 94.6],
  [727.6, 92.6],
  [836.4, 83.6],
] as const;
const SIZE = LETTERS.length;
const LOGO = `url("${logo.replace(/"/g, "%22").replace(/#/g, "%23")}")`;
const LOGO_WIDTH = 920.04;
const wait = (ms: number) => new Promise<void>((done) => setTimeout(done, ms));
const calm = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
const EASE = "cubic-bezier(0.7, 0, 0.15, 1)";

/**
 * A belépő: kilenc rublika, mögötte egy kilencszámos lakat. Jó kódnál a számok
 * helyére a logó kilenc betűje ugrik be, és a logó a fejléc helyére repül.
 */
export function Gate({ onOpen }: { onOpen: (hold: Promise<void>) => Promise<void> }) {
  const enter = hubSignIn;
  const input = useRef<HTMLInputElement>(null);
  const row = useRef<HTMLDivElement>(null);
  const film = useRef<HTMLCanvasElement>(null);
  const picture = useRef<HTMLImageElement | null>(null);
  const [scene, setScene] = useState<LockScene | null>(null);
  const [code, setCode] = useState("");
  const [seen, setSeen] = useState(-1);
  const [focus, setFocus] = useState(false);
  const [phase, setPhase] = useState<"type" | "busy" | "wrong" | "open" | "joined">("type");
  const [error, setError] = useState("");
  const [noise, setNoise] = useState<string[]>([]);
  const audio = useRef<AudioContext | null>(null);
  const laughFile = useRef<Promise<ArrayBuffer | null> | null>(null);
  const laugh = useRef<AudioBuffer | null>(null);
  useEffect(() => {
    laughFile.current = fetch("hub/kacaj.mp3").then(
      (r) => (r.ok ? r.arrayBuffer() : null),
      () => null,
    );
  }, []);
  const [exiting, setExiting] = useState(false);
  const [scare, setScare] = useState<{ until: number; intro: boolean } | null>(null);
  const remaining = hubGateWait;

  // Frissítés után is folytatódik a visszaszámlálás.
  useEffect(() => {
    remaining().then(
      ({ wait: s }) => {
        if (s > 0) setScare({ until: performance.now() + Math.min(s, 60) * 1000, intro: false });
      },
      () => {},
    );
  }, [remaining]);
  useEffect(() => () => void audio.current?.close(), []);
  // A halálfej mögött a lakat pihen, hogy ne terhelje a gépet.
  useEffect(() => scene?.rest(scare !== null && !exiting), [scene, scare, exiting]);
  const cells = useCallback(
    () =>
      [...(row.current?.querySelectorAll(".hub-cell") ?? [])].map((c) => c.getBoundingClientRect()),
    [],
  );
  const beginExit = useCallback(() => {
    setError("");
    setPhase("type");
    setExiting(true);
  }, []);
  const endScare = useCallback(() => {
    setScare(null);
    setExiting(false);
    setError("");
    setPhase("type");
    requestAnimationFrame(() => input.current?.focus());
  }, []);

  useEffect(() => scene?.type(code.length), [scene, code]);
  useEffect(() => {
    loadLogo(logo).then(
      (i) => (picture.current = i),
      () => {},
    );
  }, []);
  // A beírt szám egy pillanatra látszik, aztán ponttá válik.
  useEffect(() => {
    if (seen < 0) return;
    const id = setTimeout(() => setSeen(-1), 650);
    return () => clearTimeout(id);
  }, [seen, code]);
  // Ellenőrzés közben pörögnek a számok.
  useEffect(() => {
    if (phase !== "busy" || calm()) return;
    const id = setInterval(
      () => setNoise(LETTERS.map(() => String(Math.floor(Math.random() * 10)))),
      55,
    );
    return () => clearInterval(id);
  }, [phase]);

  const fail = async (text: string) => {
    setError(text);
    setPhase("wrong");
    scene?.wrong();
    await wait(calm() ? 0 : 520);
    setCode("");
    setPhase("type");
    input.current?.focus();
  };

  /** A betűk összezárnak a valódi logóvá, majd a fejléc helyére repülnek. */
  const reveal = async () => {
    setPhase("open");
    const opened = scene?.open() ?? Promise.resolve();
    const box = row.current;
    const target = document.querySelector<HTMLElement>("[data-logo-target]");
    if (!box || !target || calm()) return void (await opened);
    // a rublikák maguk alakulnak át betűkké
    if (film.current && picture.current)
      await morph(
        film.current,
        [...box.querySelectorAll<HTMLElement>(".hub-cell")],
        LETTERS,
        picture.current,
      );
    setPhase("joined");
    const glyphs = [...box.querySelectorAll<HTMLElement>(".hub-glyph")];
    const from = glyphs.map((g) => g.getBoundingClientRect());
    const unit = from[0]!.width / LETTERS[0][1];
    const all = box.getBoundingClientRect();
    const left = all.left + (all.width - LOGO_WIDTH * unit) / 2;
    const join = LETTERS.map(([x], i) => left + x * unit - from[i]!.left);
    glyphs.forEach((g, i) =>
      g.animate([{ transform: "none" }, { transform: `translateX(${join[i]}px)` }], {
        duration: 520,
        easing: EASE,
        fill: "forwards",
      }),
    );
    await wait(860);
    const to = target.getBoundingClientRect();
    const k = to.width / LOGO_WIDTH / unit;
    await Promise.all([
      opened,
      ...glyphs.map(
        (g, i) =>
          g.animate(
            [
              { transform: `translateX(${join[i]}px)` },
              {
                transform: `translate(${to.left + LETTERS[i]![0] * unit * k - from[i]!.left}px, ${to.top - from[i]!.top}px) scale(${k})`,
              },
            ],
            { duration: 620, delay: i * 22, easing: EASE, fill: "both" },
          ).finished,
      ),
    ]);
  };

  /** Rossz kód: jön a halálfej, utána egy percig nincs új próba. */
  const punish = async (intro: boolean) => {
    setPhase("wrong");
    setError("Ez nem a jó kód.");
    scene?.wrong();
    await wait(calm() ? 0 : 480);
    setCode("");
    const show = intro && !calm();
    input.current?.blur();
    setScare({ until: performance.now() + 60_000 + (show ? INTRO_MS : 0), intro: show });
  };

  const send = async (password: string) => {
    if (phase !== "type" || password.length !== SIZE) return;
    setPhase("busy");
    setError("");
    scene?.busy();
    try {
      const [{ result, wait: left }] = await Promise.all([
        enter({ data: { password } }),
        wait(calm() ? 0 : 500),
      ]);
      if (result === "ok") return await onOpen(reveal());
      if (result === "wrong") return await punish(true);
      if (result === "blocked") {
        setCode("");
        setScare({ until: performance.now() + Math.min(left, 60) * 1000, intro: false });
        return;
      }
      await fail("A kilenc számjegyű kód még nincs beállítva a Lovable-ben.");
    } catch {
      await fail("Nem sikerült belépni. Próbáld újra.");
    }
  };

  return (
    <GateFrame
      onScene={setScene}
      leaving={phase === "joined"}
      cover={
        scare && (
          <ScareView
            {...scare}
            audio={audio}
            laugh={laugh}
            cells={cells}
            onExit={beginExit}
            onEnd={endScare}
          />
        )
      }
    >
      <form
        className={`hub-code ${phase}`}
        onSubmit={(e: FormEvent) => {
          e.preventDefault();
          void send(code);
        }}
      >
        <label htmlFor="hub-password">Add meg a kilenc számot</label>
        <div className="hub-cells" ref={row}>
          {LETTERS.map(([x, w], i) => (
            <span
              key={x}
              aria-hidden="true"
              className={`hub-cell${focus && phase === "type" && i === Math.min(code.length, SIZE - 1) ? " now" : ""}`}
              style={{ "--i": i } as CSSProperties}
            >
              <b>
                {phase === "busy" ? (
                  (noise[i] ?? "")
                ) : i < code.length ? (
                  i === seen ? (
                    code[i]
                  ) : (
                    <i />
                  )
                ) : null}
              </b>
              <span
                className="hub-glyph"
                style={{ "--x": x, "--w": w, "--logo": LOGO } as CSSProperties}
              />
            </span>
          ))}
          <canvas ref={film} aria-hidden="true" />
          <input
            ref={input}
            id="hub-password"
            type="password"
            inputMode="numeric"
            pattern="[0-9]*"
            autoComplete="current-password"
            value={code}
            readOnly={phase !== "type" || scare !== null}
            onFocus={() => setFocus(true)}
            onBlur={() => setFocus(false)}
            onChange={(e) => {
              // hang csak a felhasználó mozdulata után indulhat
              if (!audio.current && typeof AudioContext !== "undefined") {
                const ctx = (audio.current = new AudioContext());
                void laughFile.current
                  ?.then((b) => (b ? ctx.decodeAudioData(b) : null))
                  .then(
                    (b) => (laugh.current = b),
                    () => {},
                  );
              }
              void audio.current?.resume();
              const next = e.target.value.replace(/\D/g, "").slice(0, SIZE);
              setError("");
              setSeen(next.length > code.length ? next.length - 1 : -1);
              setCode(next);
              if (next.length === SIZE) void send(next);
            }}
            aria-describedby="hub-password-error"
            autoFocus
          />
        </div>
        <p id="hub-password-error" role="alert">
          {error}
        </p>
      </form>
    </GateFrame>
  );
}

function ScareView({
  until,
  intro,
  audio,
  laugh,
  cells,
  onExit,
  onEnd,
}: {
  until: number;
  intro: boolean;
  audio: RefObject<AudioContext | null>;
  laugh: RefObject<AudioBuffer | null>;
  cells: () => DOMRect[];
  onExit: () => void;
  onEnd: () => void;
}) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [stage, setStage] = useState(intro ? "" : "counting");
  useEffect(() => {
    const scare = startScare(canvas.current!, {
      until,
      intro,
      audio: audio.current,
      laugh: laugh.current,
      cells,
      onCount: () => setStage("counting"),
      onBite: () => setStage(""),
      onExit: () => {
        setStage("leaving");
        onExit();
      },
      onEnd,
    });
    return scare.dispose;
  }, [until, intro, audio, laugh, cells, onExit, onEnd]);
  return (
    <div className={`hub-scare ${stage}`}>
      <canvas ref={canvas} aria-hidden="true" />
      <p role="alert">
        {stage === "counting" ? "Rossz kód. Ha lejár az idő, újra próbálhatod." : ""}
      </p>
    </div>
  );
}

export function GateFrame({
  children,
  cover,
  onScene,
  leaving = false,
}: {
  children: ReactNode;
  cover?: ReactNode;
  onScene?: (s: LockScene | null) => void;
  leaving?: boolean;
}) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let live = true;
    let stop: (() => void) | undefined;
    import("./lock")
      .then(({ createLock }) => {
        const el = canvas.current;
        if (!live || !el) return;
        const made = createLock(el, calm());
        const ro = new ResizeObserver(made.resize);
        ro.observe(el);
        onScene?.(made);
        setReady(true);
        stop = () => {
          ro.disconnect();
          onScene?.(null);
          made.dispose();
        };
      })
      .catch((err) => console.error("[kozpont] 3D", err));
    return () => {
      live = false;
      stop?.();
    };
  }, [onScene]);

  return (
    <div className={`hub hub-gate${ready ? " ready" : ""}${leaving ? " leaving" : ""}`}>
      <canvas ref={canvas} aria-hidden="true" />
      {/* ugyanaz a fejléc, mint belül: ide érkezik a logó */}
      <div className="hub-top hub-ghost" aria-hidden="true">
        <span>
          <img src={logo} alt="" data-logo-target />
        </span>
        <nav>
          <span>Kilépés</span>
        </nav>
      </div>
      <div className="hub-gate-body">
        {children}
        <p className="hub-sign">stay in deepfocus</p>
      </div>
      {cover}
    </div>
  );
}
