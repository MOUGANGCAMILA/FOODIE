"use client";

import {
  Body1,
  Button,
  Card,
  MessageBar,
  MessageBarBody,
  Skeleton,
  SkeletonItem,
  Title3,
} from "@fluentui/react-components";
import { ArrowClockwiseRegular, BoxRegular } from "@fluentui/react-icons";
import type { ReactNode } from "react";
import { useTranslations } from "next-intl";
import type { ResourceState } from "@/lib/useApiResource";

interface DataStateProps<T> {
  resource: ResourceState<T>;
  retry: () => void;
  emptyWhen?: (data: T) => boolean;
  emptyTitle?: string;
  emptyMessage?: string;
  emptyAction?: ReactNode;
  children(data: T): ReactNode;
}

export function DataState<T>({
  resource,
  retry,
  emptyWhen = () => false,
  emptyTitle = "Nothing here yet",
  emptyMessage = "New updates will show here when they are available.",
  emptyAction,
  children,
}: DataStateProps<T>) {
  const t = useTranslations("DataState");
  if (resource.status === "loading") {
    return (
      <Card className="state-card" aria-label={t("loading")}>
        <Skeleton aria-hidden="true">
          <SkeletonItem size={32} />
          <SkeletonItem className="state-skeleton-wide" />
          <SkeletonItem className="state-skeleton-short" />
          <SkeletonItem size={32} />
        </Skeleton>
      </Card>
    );
  }
  if (resource.status === "error") {
    return (
      <MessageBar intent="error" className="state-message">
        <MessageBarBody>
          <span>{resource.error}</span>
          <Button appearance="subtle" icon={<ArrowClockwiseRegular />} onClick={retry}>
            {t("retry")}
          </Button>
        </MessageBarBody>
      </MessageBar>
    );
  }
  if (resource.status === "empty" || (resource.status === "data" && emptyWhen(resource.data))) {
    return (
      <Card className="empty-state" appearance="filled-alternative">
        <BoxRegular className="empty-state__icon" aria-hidden="true" />
        <Title3>{emptyTitle}</Title3>
        <Body1>{emptyMessage}</Body1>
        {emptyAction}
      </Card>
    );
  }
  return <>{children(resource.data)}</>;
}
