import { addDays, toKey } from './utils';

// Reminders live in the phone's calendar, so they fire even when the app and server are asleep.
const stamp = (date: string, time: string) => `${date.replace(/-/g, '')}T${time.replace(':', '')}00`;

const nextStart = (time: string) => {
    const now = new Date();
    const [h, m] = time.split(':').map(Number);
    const today = toKey(now);
    return h * 60 + m > now.getHours() * 60 + now.getMinutes() ? today : addDays(today, 1);
};

const TITLE = 'Kaizen: plan your day';

export const googleReminderUrl = (time: string, appUrl: string) => {
    const start = stamp(nextStart(time), time);
    const params = new URLSearchParams({
        action: 'TEMPLATE',
        text: TITLE,
        details: appUrl,
        dates: `${start}/${start}`,
        recur: 'RRULE:FREQ=DAILY',
        ctz: Intl.DateTimeFormat().resolvedOptions().timeZone,
    });
    return `https://calendar.google.com/calendar/render?${params}`;
};

export const reminderFile = (time: string, appUrl: string) => {
    const start = stamp(nextStart(time), time);
    return [
        'BEGIN:VCALENDAR',
        'VERSION:2.0',
        'PRODID:-//Kaizen//Daily reminder//EN',
        'BEGIN:VEVENT',
        'UID:kaizen-daily-reminder',
        `DTSTAMP:${new Date().toISOString().replace(/[-:]/g, '').slice(0, 15)}Z`,
        `DTSTART:${start}`,
        'DURATION:PT10M',
        'RRULE:FREQ=DAILY',
        `SUMMARY:${TITLE}`,
        `DESCRIPTION:${appUrl}`,
        `URL:${appUrl}`,
        'BEGIN:VALARM',
        'ACTION:DISPLAY',
        `DESCRIPTION:${TITLE}`,
        'TRIGGER:PT0S',
        'END:VALARM',
        'END:VEVENT',
        'END:VCALENDAR',
        '',
    ].join('\r\n');
};
