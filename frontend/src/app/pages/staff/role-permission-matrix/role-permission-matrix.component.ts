import {
  ChangeDetectionStrategy,
  Component,
  inject,
  signal,
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import { TranslatePipe, TranslateService } from '@ngx-translate/core';
import { MessageService } from 'primeng/api';
import { ToastModule } from 'primeng/toast';
import { ButtonModule } from 'primeng/button';
import { TableModule } from 'primeng/table';
import { CheckboxModule } from 'primeng/checkbox';
import { BreadcrumbsComponent } from '@/core/shared/breadcrumbs/breadcrumbs.component';
import { UserAccessService } from '@/core/service/user-access.service';
import {
  Permission,
  ROLES,
  RoleDef,
} from '@/core/interface/user-access.interface';

@Component({
  selector: 'app-role-permission-matrix',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    FormsModule,
    TranslatePipe,
    ToastModule,
    ButtonModule,
    TableModule,
    CheckboxModule,
    BreadcrumbsComponent,
  ],
  templateUrl: './role-permission-matrix.component.html',
  styleUrl: './role-permission-matrix.component.scss',
})
export class RolePermissionMatrixComponent {
  private readonly service = inject(UserAccessService);
  private readonly messageService = inject(MessageService);
  private readonly translate = inject(TranslateService);

  readonly roles: RoleDef[] = ROLES;

  // Deep clone so checkbox edits stay local until Save is pressed.
  readonly permissions = signal<Permission[]>(
    this.service.getPermissions().map((p) => ({ ...p, roles: { ...p.roles } })),
  );

  trackById(_: number, row: Permission): number {
    return row.id;
  }

  trackByCode(_: number, role: RoleDef): string {
    return role.code;
  }

  save(): void {
    this.service.savePermissions(this.permissions());
    this.messageService.add({
      severity: 'success',
      summary: this.translate.instant('app.title.role.matrix'),
      detail: this.translate.instant('app.label.permissions.saved'),
    });
  }
}
