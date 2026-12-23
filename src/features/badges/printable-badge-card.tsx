'use client';

import React from 'react';
import { QRCodeSVG } from 'qrcode.react';
import { BadgeAttendeeData, roleBadgeColors, formatAttendeeSubtitle } from '@/core/utils/badge-generator';
import { cn } from '@/core/utils/utils';

interface PrintableBadgeCardProps {
  badge: BadgeAttendeeData;
  className?: string;
  showLanyardGuide?: boolean;
}

export function PrintableBadgeCard({
  badge,
  className,
  showLanyardGuide = true,
}: PrintableBadgeCardProps) {
  const roleStyle = roleBadgeColors[badge.role] || roleBadgeColors.attendee;
  const subtitle = formatAttendeeSubtitle(badge.designationOrDegree, badge.companyOrCollege);

  return (
    <div
      className={cn(
        "relative w-[300px] h-[420px] bg-card text-foreground border-2 border-border rounded-2xl overflow-hidden flex flex-col justify-between shadow-md print:shadow-none print:border print:border-border print:w-[3in] print:h-[4.2in] print:rounded-none select-none",
        className
      )}
      style={{ pageBreakInside: 'avoid' }}
    >
      {/* LANYARD PUNCH HOLE GUIDE (OPTIONAL) */}
      {showLanyardGuide && (
        <div className="absolute top-2 left-1/2 -translate-x-1/2 w-10 h-2 rounded-full border border-dashed border-border bg-muted flex items-center justify-center opacity-60 print:opacity-100">
          <span className="text-xs font-mono text-muted-foreground">clip</span>
        </div>
      )}

      {/* TOP ROLE BANNER */}
      <div
        className="w-full pt-6 pb-2.5 px-4 text-center font-semibold text-xs shadow-sm border-b"
        style={{
          backgroundColor: roleStyle.bg,
          color: roleStyle.text,
          borderColor: roleStyle.border,
        }}
      >
        {roleStyle.label}
      </div>

      {/* BADGE BODY */}
      <div className="flex-1 px-5 py-3 flex flex-col items-center justify-between text-center">
        
        {/* EVENT TITLE */}
        <div className="space-y-0.5">
          <p className="text-xs font-semibold text-muted-foreground line-clamp-1">
            {badge.eventTitle}
          </p>
          <p className="text-xs text-muted-foreground font-medium">
            {badge.eventDate} • {badge.venueName || 'Main campus'}
          </p>
        </div>

        {/* ATTENDEE NAME & TITLE */}
        <div className="my-auto space-y-1 w-full">
          <h2 className="text-2xl font-semibold text-foreground leading-tight line-clamp-2">
            {badge.name}
          </h2>
          <p className="text-xs text-muted-foreground font-medium line-clamp-1">
            {subtitle}
          </p>
        </div>

        {/* QR CODE & VERIFICATION */}
        <div className="flex flex-col items-center gap-1.5 pt-1">
          <div className="p-2 bg-card rounded-xl border border-border shadow-sm print:shadow-none">
            <QRCodeSVG
              value={badge.qrPayload}
              size={92}
              level="M"
              includeMargin={false}
            />
          </div>

          <div className="space-y-0.5">
            {badge.entryCode && (
              <p className="font-mono font-semibold text-xs text-foreground">
                PIN: {badge.entryCode}
              </p>
            )}
            <p className="font-mono text-xs text-muted-foreground">
              #{badge.ticketNumber}
            </p>
          </div>
        </div>

      </div>

      {/* BOTTOM BRANDING FOOTER */}
      <div className="w-full bg-primary text-white py-1.5 px-4 flex items-center justify-between text-xs font-semibold">
        <span className="text-muted-foreground">Eventra</span>
        <span className="text-muted-foreground font-mono">Hmac secure</span>
      </div>

    </div>
  );
}
