import {
  Component,
  computed,
  effect,
  inject,
  OnDestroy,
  signal,
  ViewChild,
} from '@angular/core';
import {
  IonHeader,
  IonToolbar,
  IonTitle,
  IonContent,
  IonRefresher,
  IonRefresherContent,
  IonItem,
  IonLabel,
  IonText,
  IonIcon,
  RefresherEventDetail,
  IonList,
  IonNote,
} from '@ionic/angular';
import { TranslatePipe } from '@ngx-translate/core';
import {
  CdkVirtualScrollViewport,
  ScrollingModule,
} from '@angular/cdk/scrolling';
import { IonRefresherCustomEvent } from '@ionic/core';
import { NotificationsService } from './notifications.service';
import { INotification } from './notification.interface';
import { addIcons } from 'ionicons';
import {
  chevronDownCircleOutline,
  chevronForwardOutline,
  notificationsOutline,
} from 'ionicons/icons';
import { Observable, Subscription, tap } from 'rxjs';
import { Router } from '@angular/router';
import { CommonModule } from '@angular/common';
import { MyRaceService } from '../myrace/myrace.service';
import { SettingsService } from '../settings/settings.service';

@Component({
  selector: 'app-notifications',
  templateUrl: 'notifications.page.html',
  styleUrls: ['notifications.page.scss'],
  imports: [
    IonNote,
    IonList,
    IonIcon,
    IonText,
    IonLabel,
    IonItem,
    IonRefresherContent,
    IonRefresher,
    IonHeader,
    IonToolbar,
    IonTitle,
    IonContent,
    CdkVirtualScrollViewport,
    ScrollingModule,
    TranslatePipe,
    CommonModule,
  ],
})
export class NotificationsPage implements OnDestroy {
  @ViewChild(CdkVirtualScrollViewport) viewport?: CdkVirtualScrollViewport;

  private atTop = true;
  private settingsService = inject(SettingsService);
  private myRaceService = inject(MyRaceService);
  private notificationsService: NotificationsService =
    inject(NotificationsService);
  private notificationSub$?: Subscription;
  private router: Router = inject(Router);

  /** Set by this page's first load; until then the skeleton shows. */
  private readonly loaded = signal(false);

  /**
   * The service's store, which already carries read state and which
   * markAsRead() and a tapped push update. undefined until the first load:
   * the store starts as [], which would otherwise flash the empty state.
   */
  readonly notifications = computed(() =>
    this.loaded() ? this.notificationsService.notifications$() : undefined,
  );

  constructor() {
    addIcons({
      chevronDownCircleOutline,
      chevronForwardOutline,
      notificationsOutline,
    });
    // Re-measured per change rather than once: the cached copy paints first
    // and the viewport must size itself against it, not wait for the
    // revalidation behind it. (The service's own effect reloads the list
    // when the language or the runner changes.)
    effect(() => {
      this.notifications();
      this.checkViewportSize();
    });
  }

  ionViewWillEnter(): void {
    this.notificationSub$?.unsubscribe();
    this.notificationSub$ = this.loadNotifications().subscribe();
  }

  ionViewWillLeave(): void {
    this.notificationSub$?.unsubscribe();
  }

  ngOnDestroy(): void {
    this.notificationSub$?.unsubscribe();
  }

  private loadNotifications(forceRefresh = false): Observable<INotification[]> {
    return this.notificationsService
      .getNotifications(
        this.settingsService.selectedLanguage$()!,
        this.myRaceService.runner$()?.event?.id,
        forceRefresh,
      )
      // The service has put this list in its store by the time it emits.
      .pipe(tap(() => this.loaded.set(true)));
  }

  private checkViewportSize() {
    setTimeout(() => this.viewport?.checkViewportSize());
  }

  doRefresh(event: IonRefresherCustomEvent<RefresherEventDetail>) {
    this.notificationSub$?.unsubscribe();
    const complete = () =>
      (event.target as HTMLIonRefresherElement)?.complete();
    this.notificationSub$ = this.loadNotifications(true).subscribe({
      next: complete,
      error: complete,
    });
  }

  onScroll() {
    if (!this.viewport) return;
    const offset = this.viewport?.measureScrollOffset('top');
    this.atTop = offset! <= 115;
  }

  isAtTop() {
    return this.atTop;
  }

  openNotification(notification: INotification) {
    this.router.navigate(['/tabs/notifications/viewer/', notification.id]);
  }
}
