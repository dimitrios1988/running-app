import {
  Component,
  ElementRef,
  Input,
  OnInit,
  ViewChild,
  ChangeDetectionStrategy,
} from '@angular/core';
import { IonIcon } from '@ionic/angular/standalone';
import { addIcons } from 'ionicons';
import { chevronForwardOutline } from 'ionicons/icons';
import { hexToRgb } from '../../shared/color.utils';
import { Router } from '@angular/router';
import { NewsElementModel } from '../../shared/page.element/page.element.model';
import { CachedSrcDirective } from '../../shared/cache/cached-src.directive';

@Component({
  selector: 'app-news',
  templateUrl: './news.component.html',
  styleUrls: ['./news.component.scss'],
  changeDetection: ChangeDetectionStrategy.Eager,
  imports: [IonIcon, CachedSrcDirective],
})
export class NewsComponent implements OnInit {
  @ViewChild('newsElement', { static: true }) newsElement!: ElementRef;
  @Input() newsElementModel!: NewsElementModel;

  constructor(private router: Router) {
    addIcons({ chevronForwardOutline });
  }

  ngOnInit() {
    if (this.newsElementModel.backgroundColor) {
      const backgroundRgb = hexToRgb(this.newsElementModel.backgroundColor);
      this.newsElement.nativeElement.style.setProperty(
        '--bg-color',
        `rgba(${backgroundRgb?.r}, ${backgroundRgb?.g}, ${backgroundRgb?.b}, 0.8)`,
      );
    } else {
      this.newsElement.nativeElement.style.setProperty(
        '--bg-color',
        'transparent',
      );
    }
    if (this.newsElementModel.textColor) {
      this.newsElement.nativeElement.style.setProperty(
        '--text-color',
        `${this.newsElementModel.textColor}`,
      );
    }
    if (this.newsElementModel.title_size) {
      this.newsElement.nativeElement.style.setProperty(
        '--title-size',
        `${this.newsElementModel.title_size}rem`,
      );
    }
    if (this.newsElementModel.subtitle_size) {
      this.newsElement.nativeElement.style.setProperty(
        '--subtitle-size',
        `${this.newsElementModel.subtitle_size}rem`,
      );
    }
  }

  navigateToNews() {
    this.router.navigate(['/tabs/home/news/']);
  }
}
