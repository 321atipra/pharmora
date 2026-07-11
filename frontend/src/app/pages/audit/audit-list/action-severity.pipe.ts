import { Pipe, PipeTransform } from '@angular/core';
import { AuditActionType } from '@/core/constrains/audit.constant';

/** Maps an audit action to its PrimeNG tag severity (TMPL-02: no method calls in bindings). */
@Pipe({ name: 'actionSeverity', standalone: true })
export class ActionSeverityPipe implements PipeTransform {
  transform(action: AuditActionType): 'success' | 'info' | 'danger' | 'warn' {
    switch (action) {
      case AuditActionType.CREATE:
        return 'success';
      case AuditActionType.UPDATE:
        return 'info';
      case AuditActionType.DELETE:
        return 'danger';
      case AuditActionType.APPROVE:
        return 'warn';
    }
  }
}
