import {
  Component,
  computed,
  inject,
  OnDestroy,
  signal,
} from '@angular/core';
import {
  IonButtons,
  IonButton,
  IonIcon,
  IonHeader,
  IonToolbar,
  IonContent,
  IonRefresher,
  IonRefresherContent,
} from '@ionic/angular';
import { addIcons } from 'ionicons';
import { chevronDownCircleOutline, settingsOutline } from 'ionicons/icons';
import { PageElementComponent } from '../shared/page.element/page.element.component';
import { HomeService } from './home.service';
import { Router } from '@angular/router';
import {
  HeaderElementModel,
  PageElementModel,
} from '../shared/page.element/page.element.model';
import { Subscription } from 'rxjs';
import { SettingsService } from '../settings/settings.service';
import { IonRefresherCustomEvent, RefresherEventDetail } from '@ionic/core';
import { TranslatePipe } from '@ngx-translate/core';
import { CachedSrcDirective } from '../shared/cache/cached-src.directive';

@Component({
  selector: 'home-tab',
  standalone: true,
  imports: [
    IonRefresherContent,
    IonRefresher,
    IonButtons,
    IonButton,
    IonIcon,
    IonHeader,
    IonToolbar,
    IonContent,
    PageElementComponent,
    TranslatePipe,
    CachedSrcDirective,
  ],
  templateUrl: './home.page.html',
  styleUrls: ['./home.page.scss'],
})
export class HomePage implements OnDestroy {
  private homeService = inject(HomeService);
  private router = inject(Router);
  private settingsService = inject(SettingsService);
  private homeElementsSub: Subscription = Subscription.EMPTY;

  readonly headerElementModel = computed<HeaderElementModel | undefined>(
    () => this.homeService.homeElements()?.headerElementModel ?? undefined,
  );

  /** The toolbar's --background, or null to keep the theme's. */
  readonly headerBackground = computed(() => {
    const color = this.headerElementModel()?.backgroundColor;
    return color?.trim() ? color : null;
  });

  readonly pageElementModels = computed<PageElementModel[]>(() => {
    const model = this.homeService.homeElements();
    if (!model) {
      return [];
    }
    return [
      ...(model.newsElementModel ? [model.newsElementModel] : []),
      ...(model.countdownTimerElementModels ?? []),
      ...(model.contentImageElementModels ?? []),
      ...(model.linkElementModels ?? []),
      ...(model.trackingElementModel ? [model.trackingElementModel] : []),
      ...(model.selfieElementModel ? [model.selfieElementModel] : []),
      ...(model.infoParentElementModel ? [model.infoParentElementModel] : []),
    ].sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
  });

  /*
   * Presentation-only flag: pageElementModels starts as [], so an empty array
   * cannot distinguish "still loading" from "no elements". Drives the skeleton.
   */
  readonly isLoading = signal(true);

  constructor() {
    addIcons({ settingsOutline, chevronDownCircleOutline });
  }

  ionViewWillEnter(): void {
    this.homeElementsSub.unsubscribe();
    this.isLoading.set(this.pageElementModels().length === 0);
    this.homeElementsSub = this.homeService
      .getHomeElements(this.settingsService.selectedLanguage$()!)
      // Cleared on the first emission rather than on completion: under
      // stale-while-revalidate the cached copy arrives first and the network
      // follows, so waiting for completion would hold the skeleton up until the
      // revalidation settles - exactly the delay the cache exists to remove.
      // `finalize` also fired on the ionViewWillLeave unsubscribe.
      .subscribe({
        next: () => this.isLoading.set(false),
        error: () => this.isLoading.set(false),
      });
  }

  ionViewWillLeave(): void {
    this.homeElementsSub.unsubscribe();
  }

  ngOnDestroy(): void {
    this.homeElementsSub.unsubscribe();
  }

  navigateToSettings() {
    void this.router.navigate(['/tabs/home/settings']);
  }

  doRefresh(event: IonRefresherCustomEvent<RefresherEventDetail>) {
    this.homeElementsSub.unsubscribe();
    const complete = () =>
      (event.target as HTMLIonRefresherElement)?.complete();
    this.homeElementsSub = this.homeService
      // A user-initiated refresh must reach the network and must surface its
      // failure, so it bypasses the cache entirely.
      .getHomeElements(this.settingsService.selectedLanguage$()!, true)
      .subscribe({ next: complete, error: complete });
  }
}
