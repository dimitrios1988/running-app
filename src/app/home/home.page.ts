import {
  Component,
  inject,
  effect,
  OnDestroy,
  ViewChild,
  ElementRef,
  ChangeDetectionStrategy,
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
} from '@ionic/angular/standalone';
import { addIcons } from 'ionicons';
import { chevronDownCircleOutline, settingsOutline } from 'ionicons/icons';
import { PageElementComponent } from '../shared/page.element/page.element.component';
import { HomeService } from './home.service';
import { Router } from '@angular/router';
import {
  HeaderElementModel,
  HomeElementModel,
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
  changeDetection: ChangeDetectionStrategy.Eager,
  styleUrls: ['./home.page.scss'],
})
export class HomePage implements OnDestroy {
  private homeService = inject(HomeService);
  private router = inject(Router);
  private settingsService = inject(SettingsService);
  private homeElementsSub: Subscription = Subscription.EMPTY;
  @ViewChild('homepageToolbar', { read: ElementRef })
  homepageToolbarElement!: ElementRef;
  pageElementModels: PageElementModel[] = [];
  headerElementModel?: HeaderElementModel;
  homeElementModel: HomeElementModel | null = null;
  /*
   * Presentation-only flag: pageElementModels starts as [], so an empty array
   * cannot distinguish "still loading" from "no elements". Drives the skeleton.
   */
  isLoading = true;

  constructor() {
    addIcons({ settingsOutline, chevronDownCircleOutline });
    effect(() => {
      this.homeElementModel = this.homeService.homeElements();
      if (this.homeElementModel) {
        this.populateHomeElements();
      }
    });
  }

  ionViewWillEnter(): void {
    this.homeElementsSub.unsubscribe();
    this.isLoading = this.pageElementModels.length === 0;
    this.homeElementsSub = this.homeService
      .getHomeElements(this.settingsService.selectedLanguage$()!)
      // Cleared on the first emission rather than on completion: under
      // stale-while-revalidate the cached copy arrives first and the network
      // follows, so waiting for completion would hold the skeleton up until the
      // revalidation settles - exactly the delay the cache exists to remove.
      // `finalize` also fired on the ionViewWillLeave unsubscribe.
      .subscribe({
        next: () => (this.isLoading = false),
        error: () => (this.isLoading = false),
      });
    this.populateHomeElements();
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

  populateHomeElements(): void {
    if (this.homeElementModel) {
      this.headerElementModel = this.homeElementModel.headerElementModel
        ? this.homeElementModel.headerElementModel
        : undefined;
      this.pageElementModels = [
        ...(this.homeElementModel.newsElementModel
          ? [this.homeElementModel.newsElementModel]
          : []),
        ...(this.homeElementModel.countdownTimerElementModels ?? []),
        ...(this.homeElementModel.contentImageElementModels ?? []),
        ...(this.homeElementModel.linkElementModels ?? []),
        ...(this.homeElementModel.trackingElementModel
          ? [this.homeElementModel.trackingElementModel]
          : []),
        ...(this.homeElementModel.selfieElementModel
          ? [this.homeElementModel.selfieElementModel]
          : []),
        ...(this.homeElementModel.infoParentElementModel
          ? [this.homeElementModel.infoParentElementModel]
          : []),
      ].sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
    }
    if (
      this.headerElementModel?.backgroundColor &&
      this.headerElementModel?.backgroundColor.trim() !== ''
    ) {
      this.homepageToolbarElement?.nativeElement.style.setProperty(
        '--background',
        this.headerElementModel?.backgroundColor,
      );
    }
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
    this.populateHomeElements();
  }
}
