using System.Text;
using Microsoft.CodeAnalysis;

namespace Hydris.Generators;

internal static class FormRead {
    private static readonly SymbolDisplayFormat FullyQualified = SymbolDisplayFormat.FullyQualifiedFormat;

    public static void EmitMember(StringBuilder sb, string indent, ITypeSymbol type, string target, string wire) {
        var underlying = UnwrapNullable(type);
        var core = underlying ?? type;
        var optional = underlying is not null || type.NullableAnnotation == NullableAnnotation.Annotated;
        var raw = "__raw_" + target;
        var key = Literal(wire);
        var full = type.ToDisplayString(FullyQualified);

        sb.Append(indent).Append("form.TryGetValue(").Append(key).Append(", out var ").Append(raw).AppendLine(");");

        if (core.SpecialType == SpecialType.System_String) {
            if (optional) {
                sb.Append(indent).Append("string? ").Append(target).Append(" = ").Append(raw).AppendLine(";");
                return;
            }
            sb.Append(indent).Append("string ").Append(target).Append(" = ").Append(raw).AppendLine(" ?? string.Empty;");
            sb.Append(indent).Append("if (").Append(raw).Append(" is null) errors.Add(").Append(key).Append(", \"required\", ").Append(Literal("The " + wire + " field is required.")).AppendLine(");");
            return;
        }

        if (core.SpecialType == SpecialType.System_Boolean) {
            sb.Append(indent).Append(full).Append(' ').Append(target).Append(" = ").Append(raw).Append(" is null ? ").Append(optional ? "null" : "false")
                .Append(" : ").Append(raw).AppendLine(" is not (\"false\" or \"0\" or \"off\");");
            return;
        }

        var parse = TryParseExpr(core);
        sb.Append(indent).Append(full).Append(' ').Append(target).AppendLine(" = default!;");
        if (parse is null) {
            sb.Append(indent).Append("errors.Add(").Append(key).Append(", \"invalid\", ").Append(Literal("The " + wire + " field cannot be sent from a form.")).AppendLine(");");
            return;
        }

        sb.Append(indent).Append("if (string.IsNullOrEmpty(").Append(raw).AppendLine("))");
        sb.Append(indent).AppendLine("{");
        if (!optional)
            sb.Append(indent).Append("    errors.Add(").Append(key).Append(", \"required\", ").Append(Literal("The " + wire + " field is required.")).AppendLine(");");
        sb.Append(indent).AppendLine("}");
        sb.Append(indent).Append("else if (").Append(parse).Append('(').Append(raw).Append(", out var __parsed_").Append(target).AppendLine("))");
        sb.Append(indent).AppendLine("{");
        sb.Append(indent).Append("    ").Append(target).Append(" = __parsed_").Append(target).AppendLine(";");
        sb.Append(indent).AppendLine("}");
        sb.Append(indent).AppendLine("else");
        sb.Append(indent).AppendLine("{");
        sb.Append(indent).Append("    errors.Add(").Append(key).Append(", \"invalid\", ").Append(Literal("The " + wire + " field is invalid.")).AppendLine(");");
        sb.Append(indent).AppendLine("}");
    }

    public static string? TryParseExpr(ITypeSymbol type) {
        if (type.TypeKind == TypeKind.Enum)
            return "global::System.Enum.TryParse<" + type.ToDisplayString(FullyQualified) + ">";
        var full = type.ToDisplayString(FullyQualified);
        return type.SpecialType switch {
            SpecialType.System_Int32 => "int.TryParse",
            SpecialType.System_Int64 => "long.TryParse",
            SpecialType.System_Int16 => "short.TryParse",
            SpecialType.System_Byte => "byte.TryParse",
            SpecialType.System_SByte => "sbyte.TryParse",
            SpecialType.System_UInt16 => "ushort.TryParse",
            SpecialType.System_UInt32 => "uint.TryParse",
            SpecialType.System_UInt64 => "ulong.TryParse",
            SpecialType.System_Single => "float.TryParse",
            SpecialType.System_Double => "double.TryParse",
            SpecialType.System_Decimal => "decimal.TryParse",
            SpecialType.System_Boolean => "bool.TryParse",
            _ => full switch {
                "global::System.Guid" => "global::System.Guid.TryParse",
                "global::System.DateTime" => "global::System.DateTime.TryParse",
                "global::System.DateTimeOffset" => "global::System.DateTimeOffset.TryParse",
                _ => null,
            },
        };
    }

    private static ITypeSymbol? UnwrapNullable(ITypeSymbol type) =>
        type is INamedTypeSymbol named && named.OriginalDefinition.SpecialType == SpecialType.System_Nullable_T
            ? named.TypeArguments[0]
            : null;

    private static string Literal(string value) =>
        Microsoft.CodeAnalysis.CSharp.SymbolDisplay.FormatLiteral(value, true);
}
