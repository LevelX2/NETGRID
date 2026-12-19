import { isPortraitId, type PortraitId } from "@netgrid/shared";

export function PlayerPortrait({ id }: { id: PortraitId }) {
  if (!isPortraitId(id)) throw new Error("invalid_portrait_id");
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
