/** 아주 작은 ZIP 만들기(압축 없이 담기만) — 한글 파일 이름(UTF-8)을 지원한다. 외부 라이브러리 없이 CSV 여러 개를 한 파일로 묶는 용도 */

export interface ZipFile { name: string; data: Uint8Array }

interface Entry { name: Uint8Array; data: Uint8Array; crc: number; offset: number }

const CRC_TABLE = Uint32Array.from({ length: 256 }, (_, n) =>
  Array.from({ length: 8 }).reduce<number>((c) => (c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1), n) >>> 0,
);

export function crc32(data: Uint8Array): number {
  return (data.reduce((c, byte) => CRC_TABLE[(c ^ byte) & 0xff] ^ (c >>> 8), 0xffffffff) ^ 0xffffffff) >>> 0;
}

/** 작은 값부터 놓는(little-endian) 바이트 */
const le = (value: number, bytes: number): number[] => Array.from({ length: bytes }, (_, i) => Math.floor(value / 2 ** (8 * i)) & 0xff);

function dosStamp(now: Date): { time: number; date: number } {
  return {
    time: (now.getHours() << 11) | (now.getMinutes() << 5) | (now.getSeconds() >> 1),
    date: ((Math.max(now.getFullYear(), 1980) - 1980) << 9) | ((now.getMonth() + 1) << 5) | now.getDate(),
  };
}

/** 두 머리글이 공유하는 앞부분: 필요한 버전·UTF-8 표시·방식(0=담기)·시각·CRC·크기·이름 길이 */
function common(e: Entry, stamp: { time: number; date: number }): number[] {
  return [...le(20, 2), ...le(0x0800, 2), ...le(0, 2), ...le(stamp.time, 2), ...le(stamp.date, 2), ...le(e.crc, 4), ...le(e.data.length, 4), ...le(e.data.length, 4), ...le(e.name.length, 2), ...le(0, 2)];
}

const localHeader = (e: Entry, s: { time: number; date: number }) => Buffer.from([...le(0x04034b50, 4), ...common(e, s)]);

function centralHeader(e: Entry, s: { time: number; date: number }): Buffer {
  return Buffer.from([...le(0x02014b50, 4), ...le(20, 2), ...common(e, s), ...le(0, 2), ...le(0, 2), ...le(0, 2), ...le(0, 4), ...le(e.offset, 4)]);
}

function endRecord(count: number, size: number, offset: number): Buffer {
  return Buffer.from([...le(0x06054b50, 4), ...le(0, 2), ...le(0, 2), ...le(count, 2), ...le(count, 2), ...le(size, 4), ...le(offset, 4), ...le(0, 2)]);
}

export function zipStore(files: ZipFile[], now: Date = new Date()): Uint8Array {
  const encoder = new TextEncoder();
  const stamp = dosStamp(now);
  const entries = files.reduce<Entry[]>((acc, f) => {
    const last = acc[acc.length - 1];
    const offset = last ? last.offset + 30 + last.name.length + last.data.length : 0;
    return [...acc, { name: encoder.encode(f.name), data: f.data, crc: crc32(f.data), offset }];
  }, []);
  const body = Buffer.concat(entries.flatMap((e) => [localHeader(e, stamp), e.name, e.data]));
  const central = Buffer.concat(entries.flatMap((e) => [centralHeader(e, stamp), e.name]));
  return new Uint8Array(Buffer.concat([body, central, endRecord(entries.length, central.length, body.length)]));
}
