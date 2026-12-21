import {
  DEFAULT_PORTRAIT_ID,
  isPortraitId,
  type PortraitId,
} from "@netgrid/shared";

export function PlayerPortrait({ id }: { id: PortraitId }) {
  if (!isPortraitId(id)) throw new Error("invalid_portrait_id");
  if (id === DEFAULT_PORTRAIT_ID)
    return (
      <span
        className="playerPortrait defaultPortrait"
        aria-hidden="true"
        data-portrait={id}
      >
        <svg viewBox="0 0 64 64" fill="none" focusable="false">
          <path
            stroke="#41859a"
            strokeWidth="1.5"
            d="M5 24V16L23 5h6M59 24V16L41 5h-6M5 34v9m54-9v9"
          />
          <path fill="#8dfbe3" d="m19 21 5-8 12-2 9 8-2 12-7 9h-8l-7-9z" />
          <path fill="#2ac8c7" d="m19 21 13-4 13 2-8 8-5 11-6-11z" />
          <path fill="#15748d" d="m32 17 13 2-2 12-7 9h-4z" />
          <path fill="#45ddcf" d="m5 56 6-9 12-6 9 6 9-6 12 6 6 9-27 8z" />
          <path fill="#167791" d="m5 56 18-9 9 13 9-13 18 9-27 8z" />
          <path fill="#abfff3" d="m11 47 12-6 9 6-9-2-14 6z" />
        </svg>
      </span>
    );
  const [group, number] = id.split("-");
  const index = Number(number) - 1;
  return (
    <span
      className="playerPortrait"
      aria-hidden="true"
      data-portrait={id}
      style={{
        backgroundImage: `url(/portraits/${group}.webp)`,
        backgroundPosition: `${(index % 6) * 20}% ${(Math.floor(index / 6) * 100) / 3}%`,
      }}
    />
  );
}

export function PlayerIdentity({
  portraitId,
  name,
}: {
  portraitId?: PortraitId | undefined;
  name: string;
}) {
  if (!portraitId) return <>{name}</>;
  return (
    <span className="playerIdentity" title={name}>
      <PlayerPortrait id={portraitId} />
      <bdi>{name}</bdi>
    </span>
  );
}
