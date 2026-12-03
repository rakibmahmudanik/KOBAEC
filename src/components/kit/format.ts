const date = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "Asia/Dhaka" });
const time = new Intl.DateTimeFormat("en-GB", { hour: "2-digit", minute: "2-digit", hourCycle: "h23", timeZone: "Asia/Dhaka" });

export const formatDate = (value: Date) => date.format(value);
export const formatDateTime = (value: Date) => `${date.format(value)}, ${time.format(value)} (Bangladesh time)`;
