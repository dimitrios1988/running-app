import { effect, inject, Injectable, signal } from '@angular/core';
import {
  map,
  Observable,
  Subscription,
  tap,
  catchError,
  throwError,
  switchMap,
  from,
} from 'rxjs';
import { INotification } from './notification.interface';
import { HttpClient } from '@angular/common/http';
import { AUTH_CREDENTIALS } from '../secrets';
import { NotificationsResp } from './notifications.resp';
import { Preferences } from '@capacitor/preferences';
import { SettingsService } from '../settings/settings.service';
import { ToastService } from '../shared/services/toast.service';
import { TranslateService } from '@ngx-translate/core';
import { MyRaceService } from '../myrace/myrace.service';
import { withHttpCache } from '../shared/cache/http-cache.context';

@Injectable({
  providedIn: 'root',
})
export class NotificationsService {
  private readonly _notifications = signal<INotification[]>([]);
  private notificationSub$: Subscription = Subscription.EMPTY;
  private backgroundRefreshSub: Subscription = Subscription.EMPTY;
  private readonly toastService = inject(ToastService);
  private readonly translateService = inject(TranslateService);
  private readonly settingsService = inject(SettingsService);
  private readonly notificationsApi = new URL(
    `/api/${AUTH_CREDENTIALS.app_name}/notifications/v1`,
    AUTH_CREDENTIALS.app_url,
  ).toString();
  private readonly http = inject(HttpClient);
  private readonly myRaceService = inject(MyRaceService);
  public readonly notifications$ = this._notifications.asReadonly();
  constructor() {
    effect(() => {
      const language = this.settingsService.selectedLanguage$();
      const eventId = this.myRaceService.runner$()?.event.id;
      if (language) {
        this.notificationSub$.unsubscribe();
        this.notificationSub$ = this.getNotifications(
          language,
          eventId,
        ).subscribe();
      }
    });
  }

  getNotifications(
    language: string,
    eventId?: number,
    forceRefresh = false,
  ): Observable<INotification[]> {
    return this.fetchNotifications(language, eventId, forceRefresh).pipe(
      catchError((error) => {
        const errorMessage = this.translateService.instant(
          'NOTIFICATIONS.ERRORS.FAILED_TO_LOAD_NOTIFICATIONS',
        );
        this.toastService.showError(errorMessage);
        return throwError(() => error);
      }),
    );
  }

  /**
   * Re-reads the list after a push is opened. HttpCacheInterceptor serves its
   * copy for 30s without touching the network, so otherwise the list could
   * come back without the notification just tapped. Silent on failure: the
   * viewer the push opens reports its own error.
   */
  refreshInBackground(): void {
    const language = this.settingsService.selectedLanguage$();
    if (!language) {
      return;
    }
    this.backgroundRefreshSub.unsubscribe();
    this.backgroundRefreshSub = this.fetchNotifications(
      language,
      this.myRaceService.runner$()?.event.id,
      true,
    ).subscribe({ error: () => undefined });
  }

  /** The request, mapping and store update, without getNotifications' error
   * toast. */
  private fetchNotifications(
    language: string,
    eventId: number | undefined,
    forceRefresh: boolean,
  ): Observable<INotification[]> {
    // `event` comes from the logged-in runner, so this list is runner-scoped
    // even though the endpoint looks like shared content.
    const context = withHttpCache({ scope: 'user', refresh: forceRefresh });
    const request$ = eventId
      ? this.http.get<NotificationsResp[]>(this.notificationsApi, {
          params: { language, event: eventId },
          context,
        })
      : this.http.get<NotificationsResp[]>(this.notificationsApi, {
          params: { language },
          context,
        });
    return request$.pipe(
      map((resp) => {
        return resp.map((item) => {
          return {
            id: item['0(notification)'].id,
            title: item['0(notification)'].title,
            message: item['0(notification)'].content,
            publishedAt: new Date(item['0(notification)'].published_at * 1000),
            isRead: false,
          };
        });
      }),
      // Read state comes from Preferences. Apply it before anyone sees the
      // list, as new objects: an OnPush view only re-renders for new
      // references, so flipping isRead on objects already emitted would leave
      // their unread dots on screen.
      switchMap((notifications) =>
        from(this.getReadNotifications()).pipe(
          map((readIds) =>
            notifications.map((notification) =>
              readIds.includes(notification.id)
                ? { ...notification, isRead: true }
                : notification,
            ),
          ),
        ),
      ),
      tap((notifications) => this._notifications.set(notifications)),
    );
  }

  getNotificationById(id: number): Observable<INotification> {
    try {
      return this.http
        .get<NotificationsResp[]>(`${this.notificationsApi}`, {
          params: { id },
        })
        .pipe(
          map((resp) => {
            return {
              id: resp[0]['0(notification)'].id,
              title: resp[0]['0(notification)'].title,
              message: resp[0]['0(notification)'].content,
              publishedAt: new Date(
                resp[0]['0(notification)'].published_at * 1000,
              ),
              isRead: false,
            };
          }),
          catchError((error) => {
            const errorMessage = this.translateService.instant(
              'NOTIFICATIONS_VIEWER.ERRORS.FAILED_TO_LOAD_NOTIFICATION',
            );
            this.toastService.showError(errorMessage);
            return throwError(() => error);
          }),
        );
    } catch (error) {
      throw new Error('Error fetching notification');
    }
  }

  async markAsRead(id: number): Promise<void> {
    const readIds = await this.getReadNotifications();
    if (!readIds.includes(id)) {
      readIds.push(id);
      await Preferences.set({
        key: 'read_notifications',
        value: JSON.stringify(readIds),
      });
    }

    const notifications = this._notifications()
      .slice()
      .map((n) => {
        if (n.id === id) {
          return { ...n, isRead: true };
        }
        return n;
      });
    this._notifications.set(notifications);
  }

  async getReadNotifications(): Promise<number[]> {
    const result = await Preferences.get({ key: 'read_notifications' });
    if (result.value) {
      return JSON.parse(result.value) as number[];
    }
    return [];
  }
}
