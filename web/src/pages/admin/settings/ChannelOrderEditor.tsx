import { cn } from '../../../lib/cn.ts';

const CHANNEL_LABELS: Record<string, string> = { WHATSAPP: 'WhatsApp', SMS: 'SMS', EMAIL: 'Email' };
const ALL_CHANNELS = ['WHATSAPP', 'SMS', 'EMAIL'];

/** Channels in the order they are tried: move up / down, remove, add back. At least one must stay. */
export function ChannelOrderEditor({ value, onChange }: { value: string[]; onChange: (value: string[]) => void }) {
  const move = (index: number, by: number) => {
    const next = [...value];
    const [item] = next.splice(index, 1);
    next.splice(index + by, 0, item);
    onChange(next);
  };
  const missing = ALL_CHANNELS.filter(channel => !value.includes(channel));
  const arrow = 'grid size-6 place-items-center rounded text-[11px] text-ink-500 hover:bg-ink-100 disabled:opacity-30';
  return (
    <div className="flex flex-wrap items-center gap-2">
      {value.map((channel, index) => (
        <div key={channel} className="flex items-center gap-1 rounded-lg bg-white py-1 pr-1 pl-2.5 ring-1 ring-ink-300">
          <span className="mr-1 text-[10px] font-bold text-gold-700">{index + 1}</span>
          <span className="text-[12px] font-medium text-ink-900">{CHANNEL_LABELS[channel]}</span>
          <button
            type="button"
            className={arrow}
            disabled={index === 0}
            onClick={() => move(index, -1)}
            aria-label={`Move ${channel} earlier`}
          >
            ←
          </button>
          <button
            type="button"
            className={arrow}
            disabled={index === value.length - 1}
            onClick={() => move(index, 1)}
            aria-label={`Move ${channel} later`}
          >
            →
          </button>
          <button
            type="button"
            className={cn(arrow, 'text-maroon-600')}
            disabled={value.length === 1}
            onClick={() => onChange(value.filter(item => item !== channel))}
            aria-label={`Don't use ${channel}`}
          >
            ✕
          </button>
        </div>
      ))}
      {missing.map(channel => (
        <button
          key={channel}
          type="button"
          onClick={() => onChange([...value, channel])}
          className="rounded-lg border border-dashed border-ink-300 px-2.5 py-1.5 text-[11px] text-ink-500 hover:border-ink-500"
        >
          + {CHANNEL_LABELS[channel]}
        </button>
      ))}
    </div>
  );
}
