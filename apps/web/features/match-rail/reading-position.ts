/** The chronicle prepends, chat appends. Keep the first visible item across reflow. */
export class ReadingPosition {
  private list: HTMLDivElement | null = null;
  private anchor: { key: string; offset: number } | undefined;
  private top = 0;
  private following = true;

  constructor(private readonly newest: "top" | "bottom") {}

  private remember = () => {
    const list = this.list;
    if (!list?.clientHeight) return;
    this.top = list.scrollTop;
    this.following =
      this.newest === "top"
        ? this.top < 3
        : list.scrollHeight - list.clientHeight - this.top < 12;
    this.anchor = undefined;
    if (this.following) return;
    const edge = list.getBoundingClientRect().top;
    for (const entry of list.querySelectorAll<HTMLElement>("[data-read-key]")) {
      const rect = entry.getBoundingClientRect();
      if (rect.bottom > edge) {
        this.anchor = { key: entry.dataset.readKey!, offset: rect.top - edge };
        break;
      }
    }
  };

  restore = () => {
    const list = this.list;
    if (!list?.clientHeight) return;
    if (this.following) {
      list.scrollTop = this.newest === "top" ? 0 : list.scrollHeight;
      return;
    }
    const anchor = this.anchor;
    const entry =
      anchor &&
      Array.from(list.querySelectorAll<HTMLElement>("[data-read-key]")).find(
        (item) => item.dataset.readKey === anchor.key,
      );
    const top =
      entry && anchor
        ? list.scrollTop +
          entry.getBoundingClientRect().top -
          list.getBoundingClientRect().top -
          anchor.offset
        : this.top;
    if (Math.abs(list.scrollTop - top) > 0.5) list.scrollTop = top;
  };

  atEnd() {
    const list = this.list;
    return (
      list &&
      list.clientHeight > 0 &&
      list.scrollHeight - list.scrollTop - list.clientHeight < 12
    );
  }

  attach = (list: HTMLDivElement | null) => {
    if (!list) return;
    this.list = list;
    this.restore();
    list.addEventListener("scroll", this.remember);
    const observer = new ResizeObserver(this.restore);
    observer.observe(list);
    return () => {
      observer.disconnect();
      list.removeEventListener("scroll", this.remember);
      this.list = null;
    };
  };
}
