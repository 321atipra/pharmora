import {
  ChangeDetectionStrategy,
  Component,
  inject,
  signal,
} from '@angular/core';
import { DatePipe, NgClass } from '@angular/common';
import { Router } from '@angular/router';
import { TranslatePipe, TranslateService } from '@ngx-translate/core';
import { MessageService } from 'primeng/api';
import { ToastModule } from 'primeng/toast';
import { ButtonModule } from 'primeng/button';
import { BreadcrumbsComponent } from '@/core/shared/breadcrumbs/breadcrumbs.component';
import { CommonTableComponent } from '@/core/shared/common-table/common-table.component';
import { CommonFiltersComponent } from '@/core/shared/common-filters/common-filters.component';
import { CommonExportComponent } from '@/core/shared/common-export/common-export.component';
import { CommonTableConfig } from '@/core/interface/common-table-config';
import { FilterField } from '@/core/interface/common-filter-config';
import { ActionConstant } from '@/core/constrains/action-constant';
import { SettingsService } from '@/core/service/settings.service';
import { SettingGroup } from '@/core/interface/settings.interface';
import { LayoutService } from '@/layout/service/layout.service';

/** Setting-group row plus a preformatted last-updated string for display. */
type SettingGroupRow = SettingGroup & { updatedAtDisplay: string };

@Component({
  selector: 'app-settings-list',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    TranslatePipe,
    ToastModule,
    ButtonModule,
    BreadcrumbsComponent,
    CommonTableComponent,
    CommonFiltersComponent,
    CommonExportComponent,
    NgClass,
  ],
  templateUrl: './settings-list.component.html',
  styleUrl: './settings-list.component.scss',
})
export class SettingsListComponent {
  private readonly service = inject(SettingsService);
  private readonly router = inject(Router);
  private readonly messageService = inject(MessageService);
  private readonly translate = inject(TranslateService);
  private readonly layoutService = inject(LayoutService);
  private readonly datePipe = new DatePipe('en-US');

  get isMobile(): boolean {
    return this.layoutService.isMobile();
  }

  /** Filter model bound to the shared `app-common-filters` bar. */
  filters: Record<string, unknown> = { searchName: '' };
  readonly FILTER_FIELDS: FilterField[] = [
    {
      key: 'searchName',
      label: 'app.label.name',
      type: 'text',
      placeholder: 'app.placeholder.name',
    },
  ];

  readonly SETTINGS_TABLE_CONFIG: CommonTableConfig = {
    tableId: 'SETTINGS_GROUPS',
    dataKey: 'id',
    hasAccordian: false,
    desktopColumns: {
      name: 'app.label.name',
      description: 'app.label.description',
      updatedAtDisplay: 'app.label.last.updated',
    },
    avatarKey: 'name',
    mobileHeader: [
      { key: 'name', position: 'left' },
      { key: 'updatedAtDisplay', position: 'right' },
    ],
    mobileSubHeader: {
      description: 'app.label.description',
    },
    actions: [
      {
        buttonId: ActionConstant.EDIT,
        icon: 'pi pi-cog',
        severity: 'info',
        tooltip: 'Configure',
        type: 'BUTTON',
      },
    ],
  };

  readonly groups = signal<SettingGroupRow[]>(
    this.toRows(this.service.getAll()),
  );

  /** Attach a preformatted last-updated string (config mode has no date formatter). */
  private toRows(list: SettingGroup[]): SettingGroupRow[] {
    return list.map((g) => ({
      ...g,
      updatedAtDisplay:
        this.datePipe.transform(g.updatedAt, 'dd-MMM-yyyy') ?? '',
    }));
  }

  private refresh(): void {
    this.groups.set(this.toRows(this.applyFilters(this.service.getAll())));
  }

  private applyFilters(rows: SettingGroup[]): SettingGroup[] {
    const name = ((this.filters['searchName'] as string) || '')
      .trim()
      .toLowerCase();
    return rows.filter((g) => {
      if (name && !g.name.toLowerCase().includes(name)) return false;
      return true;
    });
  }

  search(): void {
    this.refresh();
  }

  reset(): void {
    // the shared filter bar clears `filters` via two-way binding before this fires
    this.refresh();
  }

  editGroup(row: SettingGroup): void {
    this.router.navigate(['/settings/edit', row.id]);
  }

  handleAction(event: { action: string; row: SettingGroup }): void {
    if (event.action === ActionConstant.EDIT) {
      this.editGroup(event.row);
    }
  }

  onExport(): void {
    this.notify();
  }

  private notify(): void {
    this.messageService.add({
      severity: 'info',
      summary: this.translate.instant('app.label.export'),
      detail: this.translate.instant('app.label.backend.pending'),
    });
  }
}
